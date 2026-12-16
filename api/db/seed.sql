SET LOCAL search_path=vacation,public;
INSERT INTO category VALUES ('culture','Cultura'),('cafes','Cafés'),('nature','Natureza') ON CONFLICT DO NOTHING;
INSERT INTO region VALUES
 ('br','Brasil','','country',ST_Point(-51,-10,4326)),
 ('rio','Rio de Janeiro','Brasil','city',ST_Point(-43.18,-22.92,4326)),
 ('sp','São Paulo','Brasil','city',ST_Point(-46.63,-23.55,4326)),
 ('tokyo','東京','日本','city',ST_Point(139.69,35.68,4326)),
 ('centro','Centro','Rio de Janeiro, Brasil','neighborhood',ST_Point(-43.18,-22.91,4326))
ON CONFLICT DO NOTHING;
INSERT INTO place VALUES
 ('museum','Museu Demo','Rio de Janeiro',ST_Point(-43.179,-22.913,4326),true),
 ('cafe','Café Demo','Rio de Janeiro',ST_Point(-43.195,-22.921,4326),true),
 ('street','Rua Demo','Rio de Janeiro',ST_Point(-43.181,-22.92,4326),true),
 ('hidden','Privado Demo','Rio de Janeiro',ST_Point(-43.18,-22.92,4326),false),
 ('east','Ilha Demo','Leste',ST_Point(179,0,4326),true),
 ('west','Ilha Demo','Oeste',ST_Point(-179,0,4326),true),
 ('line','Linha Demo','Pacífico',ST_Point(-180,0,4326),true)
ON CONFLICT DO NOTHING;
INSERT INTO place_category VALUES ('museum','culture'),('museum','nature'),('cafe','cafes'),('cafe','culture') ON CONFLICT DO NOTHING;
INSERT INTO profile_public VALUES ('a','demo_a'),('b','demo_b') ON CONFLICT DO NOTHING;
INSERT INTO post VALUES
 ('old','museum','a','Visita',null,'2026-10','2026-11-05T12:00Z',true),
 ('new','museum','b',null,'Relato fictício','2026-09','2026-12-01T12:00Z',true),
 ('removed','museum','a',null,null,null,'2026-12-02T12:00Z',false),
 ('private','hidden','b',null,null,null,'2026-11-01T12:00Z',true)
ON CONFLICT DO NOTHING;
INSERT INTO media SELECT id,n,'https://example.invalid/'||id||n||'.jpg','Foto de teste '||n FROM post CROSS JOIN generate_series(1,2)n WHERE id IN ('old','new','removed','private') ON CONFLICT DO NOTHING;
INSERT INTO archive_item
 SELECT id||n,id,'Acervo sintético',id||n,'Teste','https://example.invalid/source','Apenas teste','https://example.invalid/'||id||n||'.jpg','Exemplo',true
 FROM place CROSS JOIN generate_series(1,3)n WHERE id IN ('cafe','east','west','line','hidden','museum') ON CONFLICT DO NOTHING;
