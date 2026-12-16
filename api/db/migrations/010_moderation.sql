-- Etapa 7 · Moderação. Decisões de Matthew em 16/12/2026:
-- regras da comunidade (RN-MOD-09), toda decisão pode ser desfeita por qualquer
-- moderador, unir lugares leva publicações e salvos, e o moderador marca área sensível.
SET LOCAL search_path=vacation,public;

CREATE TABLE rule(
 id text PRIMARY KEY,
 position int NOT NULL UNIQUE,
 title text NOT NULL,
 description text NOT NULL
);
INSERT INTO rule VALUES
 ('not-the-place',1,'Foto ou relato não é do lugar',
  'As fotos e o relato precisam mostrar o lugar escolhido.'),
 ('offensive',2,'Conteúdo ofensivo, violento ou discriminatório',
  'Não publique ataques, ameaças, violência explícita ou discriminação.'),
 ('personal-data',3,'Dados pessoais ou pessoas identificáveis sem consentimento',
  'Não mostre documentos, placas, endereços ou rostos de quem não autorizou.'),
 ('spam',4,'Propaganda ou spam',
  'Publicações servem para contar uma experiência, não para anunciar.'),
 ('copyright',5,'Conteúdo de outra pessoa sem permissão',
  'Publique só fotos e textos seus ou com permissão de quem os fez (direitos autorais).'),
 ('sensitive-place',6,'Expõe um local sensível',
  'Não revele a localização de lugares que precisam de proteção.');

-- Ponto exato e ponto público separados: em área sensível, point vira o centro de uma
-- célula de 0,09° (cerca de 10 km) e o exato fica só em exact_point, que nenhuma rota
-- pública lê.
ALTER TABLE place
 ADD COLUMN sensitive boolean NOT NULL DEFAULT false,
 ADD COLUMN exact_point geometry(Point,4326),
 ADD COLUMN merged_into text REFERENCES place,
 ADD CONSTRAINT exact_when_sensitive CHECK(sensitive=(exact_point IS NOT NULL)),
 ADD CONSTRAINT merged_hidden CHECK(merged_into IS NULL OR (NOT visible AND status='merged'));
ALTER TABLE place DROP CONSTRAINT place_status_check,
 ADD CONSTRAINT place_status_check CHECK(status IN ('approved','pending','refused','merged'));

CREATE FUNCTION cell_center(p geometry) RETURNS geometry
LANGUAGE sql IMMUTABLE AS $$
 SELECT ST_Point(floor(ST_X(p)/0.09)*0.09+0.045,floor(ST_Y(p)/0.09)*0.09+0.045,4326)
$$;

-- Cada decisão: quem, o quê, a regra e o estado anterior, para poder desfazer.
-- changes=false quando a decisão não mudou nada além da fila (arquivar denúncia).
CREATE TABLE moderation_action(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 review_id uuid REFERENCES review ON DELETE SET NULL,
 kind text NOT NULL CHECK(kind IN ('post','place')),
 target text NOT NULL,
 action text NOT NULL CHECK(action IN ('approve','remove','hide','merge','dismiss','sensitive','unsensitive')),
 rule text REFERENCES rule,
 changes boolean NOT NULL DEFAULT true,
 previous jsonb NOT NULL DEFAULT '{}',
 moderator text REFERENCES vacation_auth."user" ON DELETE SET NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 undone_at timestamptz,
 undone_by text REFERENCES vacation_auth."user" ON DELETE SET NULL,
 CHECK((action IN ('remove','hide'))=(rule IS NOT NULL))
);
CREATE INDEX action_target ON moderation_action(kind,target,created_at DESC);
CREATE INDEX action_recent ON moderation_action(created_at DESC);

-- O aviso de duplicado compara com o ponto exato quando o lugar é sensível.
CREATE OR REPLACE FUNCTION similar_places(name text,lon float8,lat float8,skip text DEFAULT NULL)
RETURNS TABLE(id text,name text,context text,pending boolean)
LANGUAGE sql STABLE SET search_path=vacation,public AS $$
 SELECT l.id,l.name,l.context,l.status='pending' FROM place l
 WHERE (l.visible OR l.status='pending') AND l.id IS DISTINCT FROM skip AND NOT l.sensitive
  AND ST_DWithin(l.point::geography,ST_Point(lon,lat,4326)::geography,50)
  AND similarity(fold(l.name),fold(similar_places.name))>=0.5
 UNION ALL
 SELECT l.id,l.name,l.context,l.status='pending' FROM place l
 WHERE (l.visible OR l.status='pending') AND l.id IS DISTINCT FROM skip AND l.sensitive
  AND ST_DWithin(l.exact_point::geography,ST_Point(lon,lat,4326)::geography,50)
  AND similarity(fold(l.name),fold(similar_places.name))>=0.5
 ORDER BY 4,2,1
$$;
