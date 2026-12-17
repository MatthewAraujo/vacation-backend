-- Etapa 4: origem dos lugares, importação do OpenStreetMap e aviso de duplicado.
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;
CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA public;
SET LOCAL search_path=vacation,public;

ALTER TABLE place
 ADD COLUMN origin text NOT NULL DEFAULT 'community' CHECK(origin IN ('community','osm','archive')),
 ADD COLUMN osm_id text UNIQUE CHECK(osm_id ~ '^(node|way|relation)/[0-9]+$'),
 -- Correção aprovada por moderador: a reimportação não sobrescreve nome, contexto nem posição.
 ADD COLUMN corrected_at timestamptz,
 -- Sumiu do OpenStreetMap numa reimportação e saiu do ar; volta se reaparecer.
 ADD COLUMN osm_missing_at timestamptz,
 ADD CONSTRAINT osm_origin CHECK((origin='osm')=(osm_id IS NOT NULL));

-- Busca de vizinhos em metros (aviso de duplicado) usa este índice.
CREATE INDEX place_geography ON place USING gist((point::geography)) WHERE visible;

-- Nome para comparar: sem acentos, minúsculo, espaços simples.
CREATE FUNCTION fold(text) RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
 RETURN regexp_replace(lower(public.unaccent('public.unaccent'::regdictionary,$1)),'\s+',' ','g');

-- RN-PLC-11: nome parecido a até 50 m. A distância usa o índice espacial; a semelhança
-- (pg_trgm) é calculada só nos poucos vizinhos.
CREATE FUNCTION similar_places(name text,lon float8,lat float8,skip text DEFAULT NULL)
RETURNS TABLE(id text,name text,context text,pending boolean)
LANGUAGE sql STABLE SET search_path=vacation,public AS $$
 SELECT l.id,l.name,l.context,false FROM place l
 WHERE l.visible AND l.id IS DISTINCT FROM skip
  AND ST_DWithin(l.point::geography,ST_Point(lon,lat,4326)::geography,50)
  AND similarity(fold(l.name),fold(similar_places.name))>=0.5
 UNION ALL
 SELECT r.id::text,r.payload->>'name',r.payload->>'context',true FROM review r
 WHERE r.kind='proposal' AND r.outcome IS NULL AND r.target IS DISTINCT FROM skip
  AND ST_DWithin(ST_Point((r.payload->>'lon')::float8,(r.payload->>'lat')::float8,4326)::geography,ST_Point(lon,lat,4326)::geography,50)
  AND similarity(fold(r.payload->>'name'),fold(similar_places.name))>=0.5
 ORDER BY 4,2,1
$$;

-- Base aberta (ODbL): só lugares no ar, sem nada de contas ou publicações.
CREATE VIEW open_place AS
 SELECT l.id,l.name,l.context,ST_X(l.point) longitude,ST_Y(l.point) latitude,l.origin,l.osm_id,
  coalesce(array_agg(c.category_id ORDER BY c.category_id) FILTER (WHERE c.category_id IS NOT NULL),'{}') categories
 FROM place l LEFT JOIN place_category c ON c.place_id=l.id
 WHERE l.visible GROUP BY l.id;
