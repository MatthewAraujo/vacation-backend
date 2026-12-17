-- Etapa 5 (MAT-72): lugar novo sugerido vira um lugar pendente, e o autor da sugestão
-- pode publicar nele. Consequência da RN-PLC-10 na Especificação 0.2.
SET LOCAL search_path=vacation,public;

ALTER TABLE place
 ADD COLUMN status text NOT NULL DEFAULT 'approved' CHECK(status IN ('approved','pending','refused')),
 ADD COLUMN suggested_by text REFERENCES vacation_auth."user" ON DELETE SET NULL,
 -- Pendente ou recusado nunca fica no ar.
 ADD CONSTRAINT status_visible CHECK(status='approved' OR NOT visible);
CREATE INDEX place_pending ON place(suggested_by) WHERE status<>'approved';

-- Sugestões pendentes de antes desta migração ganham o lugar pendente.
INSERT INTO place(id,name,context,point,visible,origin,status,suggested_by)
SELECT r.target,r.payload->>'name',r.payload->>'context',
 ST_Point((r.payload->>'lon')::float8,(r.payload->>'lat')::float8,4326),false,'community','pending',r.reporter
FROM review r WHERE r.kind='proposal' AND r.outcome IS NULL
ON CONFLICT (id) DO NOTHING;
INSERT INTO place_category
SELECT r.target,r.payload->>'category' FROM review r
WHERE r.kind='proposal' AND r.outcome IS NULL ON CONFLICT DO NOTHING;

-- Aviso de duplicado: as sugestões pendentes agora são lugares pendentes.
CREATE OR REPLACE FUNCTION similar_places(name text,lon float8,lat float8,skip text DEFAULT NULL)
RETURNS TABLE(id text,name text,context text,pending boolean)
LANGUAGE sql STABLE SET search_path=vacation,public AS $$
 SELECT l.id,l.name,l.context,l.status='pending' FROM place l
 WHERE (l.visible OR l.status='pending') AND l.id IS DISTINCT FROM skip
  AND ST_DWithin(l.point::geography,ST_Point(lon,lat,4326)::geography,50)
  AND similarity(fold(l.name),fold(similar_places.name))>=0.5
 ORDER BY 4,2,1
$$;

-- Conta excluída: as sugestões pendentes dela são recusadas (as publicações já são apagadas).
CREATE OR REPLACE FUNCTION vacation.erase_profile() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 DELETE FROM vacation.media WHERE post_id IN (SELECT id FROM vacation.post WHERE author_id=OLD.id);
 DELETE FROM vacation.bookmark WHERE kind='post' AND target IN (SELECT id FROM vacation.post WHERE author_id=OLD.id);
 DELETE FROM vacation.post WHERE author_id=OLD.id;
 DELETE FROM vacation.profile_public WHERE id=OLD.id;
 UPDATE vacation.review SET reason='Conta excluída',payload=NULL,outcome=coalesce(outcome,'cancelled') WHERE reporter=OLD.id AND kind IN ('proposal','correction');
 UPDATE vacation.place SET status='refused' WHERE suggested_by=OLD.id AND status='pending';
 RETURN OLD;
END $$;
