-- Etapa 8 · Conteúdo inicial. Decisões de Matthew em 16/12/2026: fotos do Commons pela
-- ligação com o Wikidata e resumo da Wikipédia em português, com crédito e licença.
SET LOCAL search_path=vacation,public;

-- Item do Wikidata ligado ao lugar, vindo da etiqueta wikidata do OpenStreetMap.
ALTER TABLE place ADD COLUMN wikidata text CHECK(wikidata ~ '^Q[0-9]+$');
CREATE INDEX place_wikidata ON place(wikidata) WHERE wikidata IS NOT NULL;

-- Primeiro parágrafo do artigo, separado dos relatos da comunidade (CC BY-SA).
CREATE TABLE place_wiki(
 place_id text PRIMARY KEY REFERENCES place ON DELETE CASCADE,
 title text NOT NULL CHECK(btrim(title)<>''),
 extract text NOT NULL CHECK(btrim(extract)<>'' AND length(extract)<=1500),
 url text NOT NULL CHECK(url ~ '^https://pt\.wikipedia\.org/'),
 license text NOT NULL DEFAULT 'CC BY-SA 4.0',
 fetched_at timestamptz NOT NULL DEFAULT now()
);
