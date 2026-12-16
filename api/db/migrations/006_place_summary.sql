-- Resumo por lugar para o mapa: publicações públicas e capa, mantido na hora por gatilhos.
-- Decisão de 16/12/2026 (Matthew): atualizar na mesma transação da mudança, sem atraso.
SET LOCAL search_path=vacation,public;

CREATE TABLE place_summary(
 place_id text PRIMARY KEY REFERENCES place ON DELETE CASCADE,
 posts int NOT NULL CHECK(posts>0),
 cover text NOT NULL,
 alt text NOT NULL
);
CREATE INDEX post_author ON post(author_id);

-- Mesmas regras de public_post, sem a visibilidade do lugar, que discovery já filtra.
-- A trava e o recálculo em comandos separados fazem duas transações concorrentes no
-- mesmo lugar terminarem com o resumo de quem confirmou por último. Os lugares dividem
-- 256 travas, sempre na mesma ordem, para limitar a memória e evitar impasse.
CREATE FUNCTION refresh_place_summary(ids text[]) RETURNS void
LANGUAGE plpgsql SET search_path=vacation,public AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(20261216,bucket)
 FROM (SELECT DISTINCT abs(hashtext(id))%256 AS bucket FROM unnest(ids) id
  WHERE id IS NOT NULL ORDER BY 1) s;
 DELETE FROM place_summary WHERE place_id=ANY(ids);
 INSERT INTO place_summary(place_id,posts,cover,alt)
 SELECT p.place_id,count(*)::int,
  (array_agg(m.url ORDER BY p.published_at DESC,p.id))[1],
  (array_agg(m.alt ORDER BY p.published_at DESC,p.id))[1]
 FROM post p
 JOIN visible_profile a ON a.id=p.author_id
 JOIN LATERAL (SELECT url,alt FROM media WHERE post_id=p.id ORDER BY position LIMIT 1) m ON true
 WHERE p.place_id=ANY(ids) AND p.visible
 GROUP BY p.place_id;
END $$;

CREATE FUNCTION summary_from_post() RETURNS trigger
LANGUAGE plpgsql SET search_path=vacation,public AS $$
BEGIN
 IF TG_OP='INSERT' THEN
  PERFORM refresh_place_summary(ARRAY(SELECT DISTINCT place_id FROM new_rows));
 ELSIF TG_OP='DELETE' THEN
  PERFORM refresh_place_summary(ARRAY(SELECT DISTINCT place_id FROM old_rows));
 ELSE
  PERFORM refresh_place_summary(ARRAY(
   SELECT place_id FROM new_rows UNION SELECT place_id FROM old_rows));
 END IF;
 RETURN NULL;
END $$;
CREATE TRIGGER summary_post_insert AFTER INSERT ON post
 REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION summary_from_post();
CREATE TRIGGER summary_post_update AFTER UPDATE ON post
 REFERENCING NEW TABLE AS new_rows OLD TABLE AS old_rows
 FOR EACH STATEMENT EXECUTE FUNCTION summary_from_post();
CREATE TRIGGER summary_post_delete AFTER DELETE ON post
 REFERENCING OLD TABLE AS old_rows FOR EACH STATEMENT EXECUTE FUNCTION summary_from_post();

CREATE FUNCTION summary_from_media() RETURNS trigger
LANGUAGE plpgsql SET search_path=vacation,public AS $$
BEGIN
 IF TG_OP='INSERT' THEN
  PERFORM refresh_place_summary(ARRAY(
   SELECT DISTINCT p.place_id FROM post p JOIN new_rows n ON n.post_id=p.id));
 ELSIF TG_OP='DELETE' THEN
  PERFORM refresh_place_summary(ARRAY(
   SELECT DISTINCT p.place_id FROM post p JOIN old_rows o ON o.post_id=p.id));
 ELSE
  PERFORM refresh_place_summary(ARRAY(
   SELECT p.place_id FROM post p JOIN new_rows n ON n.post_id=p.id
   UNION SELECT p.place_id FROM post p JOIN old_rows o ON o.post_id=p.id));
 END IF;
 RETURN NULL;
END $$;
CREATE TRIGGER summary_media_insert AFTER INSERT ON media
 REFERENCING NEW TABLE AS new_rows FOR EACH STATEMENT EXECUTE FUNCTION summary_from_media();
CREATE TRIGGER summary_media_update AFTER UPDATE ON media
 REFERENCING NEW TABLE AS new_rows OLD TABLE AS old_rows
 FOR EACH STATEMENT EXECUTE FUNCTION summary_from_media();
CREATE TRIGGER summary_media_delete AFTER DELETE ON media
 REFERENCING OLD TABLE AS old_rows FOR EACH STATEMENT EXECUTE FUNCTION summary_from_media();

-- Confirmação, pedido e cancelamento de exclusão mudam a visibilidade do autor.
CREATE FUNCTION summary_from_user() RETURNS trigger
LANGUAGE plpgsql SET search_path=vacation,public AS $$
BEGIN
 IF TG_OP='DELETE' THEN
  PERFORM refresh_place_summary(ARRAY(
   SELECT DISTINCT p.place_id FROM post p JOIN old_rows o ON o.id=p.author_id));
 ELSE
  PERFORM refresh_place_summary(ARRAY(
   SELECT DISTINCT p.place_id FROM post p
   JOIN new_rows n ON n.id=p.author_id JOIN old_rows o ON o.id=n.id
   WHERE n."emailVerified" IS DISTINCT FROM o."emailVerified"
    OR n.deletion_at IS DISTINCT FROM o.deletion_at));
 END IF;
 RETURN NULL;
END $$;
CREATE TRIGGER summary_user_update AFTER UPDATE ON vacation_auth."user"
 REFERENCING NEW TABLE AS new_rows OLD TABLE AS old_rows
 FOR EACH STATEMENT EXECUTE FUNCTION summary_from_user();
CREATE TRIGGER summary_user_delete AFTER DELETE ON vacation_auth."user"
 REFERENCING OLD TABLE AS old_rows FOR EACH STATEMENT EXECUTE FUNCTION summary_from_user();

SELECT refresh_place_summary(ARRAY(SELECT id FROM place));

CREATE OR REPLACE VIEW discovery AS
 SELECT l.*, coalesce(s.posts,0) AS posts,
 coalesce(s.cover,a.url) AS cover,coalesce(s.alt,a.alt) AS alt,
 CASE WHEN s.posts IS NULL THEN 'archive' ELSE 'community' END AS kind,
 a.source,a.credit,a.origin,a.license
 FROM place l
 LEFT JOIN place_summary s ON s.place_id=l.id
 LEFT JOIN LATERAL (
  SELECT * FROM archive_item WHERE place_id=l.id AND authorized ORDER BY id LIMIT 1
 ) a ON s.posts IS NULL
 WHERE l.visible AND (s.posts IS NOT NULL OR a.id IS NOT NULL);
