CREATE EXTENSION IF NOT EXISTS postgis;
CREATE SCHEMA vacation;
SET LOCAL search_path=vacation,public;
CREATE TABLE place (
 id text PRIMARY KEY, name text NOT NULL CHECK(btrim(name)<>''),
 context text NOT NULL, point geometry(Point,4326) NOT NULL,
 visible boolean NOT NULL DEFAULT false,
 CHECK(NOT ST_IsEmpty(point) AND ST_X(point)>=-180 AND ST_X(point)<180 AND ST_Y(point) BETWEEN -90 AND 90)
);
CREATE INDEX place_geo ON place USING gist(point) WHERE visible;
CREATE TABLE category(id text PRIMARY KEY, name text NOT NULL);
CREATE TABLE place_category(
 place_id text REFERENCES place, category_id text REFERENCES category,
 PRIMARY KEY(place_id,category_id)
);
CREATE INDEX category_places ON place_category(category_id,place_id);
CREATE TABLE region(
 id text PRIMARY KEY, name text NOT NULL, context text NOT NULL,
 kind text NOT NULL CHECK(kind IN ('country','city','neighborhood')),
 point geometry(Point,4326) NOT NULL
);
CREATE TABLE profile_public(id text PRIMARY KEY, username text UNIQUE NOT NULL);
CREATE TABLE post(
 id text PRIMARY KEY, place_id text NOT NULL REFERENCES place,
 author_id text NOT NULL REFERENCES profile_public,
 title text, body text, experience_date text,
 published_at timestamptz NOT NULL, visible boolean NOT NULL DEFAULT false,
 CHECK(experience_date IS NULL OR (experience_date ~ '^[0-9]{4}(-[0-9]{2}(-[0-9]{2})?)?$'
 AND (experience_date || CASE length(experience_date) WHEN 4 THEN '-01-01' WHEN 7 THEN '-01' ELSE '' END)::date IS NOT NULL))
);
CREATE INDEX latest_post ON post(place_id,published_at DESC,id) WHERE visible;
CREATE TABLE media(
 post_id text REFERENCES post, position smallint CHECK(position BETWEEN 1 AND 10),
 url text NOT NULL CHECK(btrim(url)<>''), alt text NOT NULL,
 PRIMARY KEY(post_id,position)
);
CREATE TABLE archive_item(
 id text PRIMARY KEY, place_id text NOT NULL REFERENCES place,
 source text NOT NULL, external_id text NOT NULL, credit text NOT NULL,
 origin text NOT NULL, license text NOT NULL, url text NOT NULL, alt text NOT NULL,
 authorized boolean NOT NULL DEFAULT false, UNIQUE(source,external_id),
 CHECK(btrim(credit)<>'' AND btrim(license)<>'' AND btrim(origin)<>'' AND btrim(source)<>'' AND btrim(url)<>'')
);
CREATE INDEX archive_place ON archive_item(place_id,id) WHERE authorized;
-- Only public posts with at least one prepared image participate in reads.
CREATE VIEW public_post AS
 SELECT p.*, m.url AS cover, m.alt, a.username
 FROM post p JOIN place l ON l.id=p.place_id AND l.visible
 JOIN profile_public a ON a.id=p.author_id
 JOIN LATERAL (SELECT url,alt FROM media WHERE post_id=p.id ORDER BY position LIMIT 1) m ON true
 WHERE p.visible;
CREATE VIEW discovery AS
 SELECT l.*, coalesce(p.total,0) AS posts,
 coalesce(p.cover,a.url) AS cover,coalesce(p.alt,a.alt) AS alt,
 CASE WHEN p.total IS NULL THEN 'archive' ELSE 'community' END AS kind,
 a.source,a.credit,a.origin,a.license
 FROM place l
 LEFT JOIN LATERAL (
  SELECT count(*) OVER()::int AS total,cover,alt FROM public_post
  WHERE place_id=l.id ORDER BY published_at DESC,id LIMIT 1
 ) p ON true
 LEFT JOIN LATERAL (
  SELECT * FROM archive_item WHERE place_id=l.id AND authorized ORDER BY id LIMIT 1
 ) a ON p.total IS NULL
 WHERE l.visible AND (p.total IS NOT NULL OR a.id IS NOT NULL);
