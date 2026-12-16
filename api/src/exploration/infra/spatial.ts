import type { MapQuery } from "../application/map-reader";

// Especificação 0.2: até 60 lugares na região, cada um volta como marcador.
// Acima disso, os lugares voltam agrupados em células de 60 px.
export const MARKER_LIMIT = 60;
export const CELL_PX = 60;

// Canonical longitudes use [-180,180). Include -180 on a window ending at +180.
export const FEW_RECORDS = 3;

// Lugares da descoberta. Com ano, cada lugar conta só as publicações daquele ano,
// com a capa da mais recente delas, e o acervo sai porque não tem data de experiência.
const discovery = `(SELECT d.id,d.name,d.context,d.point,d.posts,d.cover,d.alt,d.kind,
 d.source,d.credit,d.origin,d.license,
 CASE WHEN d.kind='archive' THEN (SELECT count(*)::int FROM vacation.archive_item
  WHERE place_id=d.id AND authorized) ELSE d.posts END AS records
 FROM vacation.discovery d WHERE $8::text IS NULL)`;
const ofYear = `(SELECT l.id,l.name,l.context,l.point,s.posts,s.cover,s.alt,
 'community'::text AS kind,NULL::text AS source,NULL::text AS credit,
 NULL::text AS origin,NULL::text AS license,s.posts AS records
 FROM vacation.place l JOIN LATERAL (
  SELECT count(*)::int AS posts,
  (array_agg(cover ORDER BY published_at DESC,id))[1] AS cover,
  (array_agg(alt ORDER BY published_at DESC,id))[1] AS alt
  FROM vacation.public_post WHERE place_id=l.id AND left(experience_date,4)=$8
 ) s ON s.posts>0 WHERE l.visible)`;

export function spatial({ viewport, zoom, categoryId, year, few }: MapQuery) {
	const { longitude: w, latitude: s } = viewport.southwest;
	const { longitude: e, latitude: n } = viewport.northeast;
	const wrap = viewport.crossesAntimeridian;
	const span = (wrap ? 360 + e : e) - w;
	const area = wrap
		? "(point && ST_MakeEnvelope($1,$2,180,$4,4326) OR point && ST_MakeEnvelope(-180,$2,$3,$4,4326))"
		: "(point && ST_MakeEnvelope($1,$2,$3,$4,4326) OR ($3=180 AND point && ST_MakeEnvelope(-180,$2,-180,$4,4326)))";
	// Especificação 0.2: células de 60 px em tiles de 256 px (360° / 256 px por pixel no zoom 0).
	// O zoom é limitado a 30 para a grade continuar finita.
	const size = (CELL_PX * 360) / 256 / 2 ** Math.min(zoom, 30);
	const args = [w, s, e, n, categoryId ?? null, size, span, year ?? null];
	// Um OR entre "sem filtro" e "tem a categoria" faz o planejador errar a estimativa
	// e comparar cada lugar com todos os resumos. Cada caso recebe o próprio SQL.
	const category =
		categoryId === undefined
			? "AND $5::text IS NULL"
			: `AND EXISTS (SELECT 1 FROM vacation.place_category
 WHERE place_id=d.id AND category_id=$5)`;
	const sql = `WITH area AS (
 SELECT d.*,ST_Y(point) lat,ST_X(point) lon,
 ST_X(point)+CASE WHEN ST_X(point)<$1 THEN 360 ELSE 0 END x
 FROM ${year === undefined ? discovery : ofYear} d WHERE ${area}
 AND ST_Y(point) BETWEEN $2 AND $4
 AND ST_X(point)+CASE WHEN ST_X(point)<$1 THEN 360 ELSE 0 END
 BETWEEN $1 AND CASE WHEN $1>$3 THEN $3+360 ELSE $3 END
 ${category}
 ${few ? `AND d.records<=${FEW_RECORDS}` : ""}
 ), cells AS (
 SELECT *,floor((x-$1)/$6::float8)::bigint || ':' ||
 floor((lat-$2)/$6::float8)::bigint AS cell,
 ST_DistanceSphere(point,ST_Point(
 CASE WHEN $1+$7::float8/2>180 THEN $1+$7::float8/2-360 ELSE $1+$7::float8/2 END,
 ($2+$4)/2,4326)) AS distance
 FROM area )`;
	return { args, sql };
}

export const groups = `
SELECT min(cell) cell,count(*)::int places,sum(posts)::int posts,
 count(*) FILTER (WHERE kind='archive')::int archives,
 min(id) id,avg(lat) latitude,
 avg(x)-CASE WHEN avg(x)>=180 THEN 360 ELSE 0 END longitude
FROM (SELECT *,count(*) OVER () AS total FROM cells) c
GROUP BY CASE WHEN total>${MARKER_LIMIT} THEN cell ELSE id END
ORDER BY min(cell),min(id)`;

export const cards = `
SELECT id AS "placeId",name,context,kind,lat latitude,lon longitude,
 posts AS "publicPostCount",cover,alt,
 CASE WHEN kind='archive' THEN json_build_object('source',source,'credit',credit,
 'origin',origin,'license',license) END AS attribution
FROM cells WHERE ($9::text IS NULL OR cell=$9)
ORDER BY distance,name,id LIMIT $10 OFFSET $11`;

export type Sort = "recent" | "saved";
export const ORDER: Record<Sort, string> = {
	recent: `"publishedAt" DESC NULLS LAST,id`,
	saved: `saves DESC,"publishedAt" DESC NULLS LAST,id`,
};

// Registros da área: publicações públicas dos lugares da comunidade e fotos de acervo
// dos lugares sem publicação, os mesmos lugares e filtros dos marcadores.
// Acervo não tem data nem salvos, então fica depois das publicações nas duas ordens.
export function feed(sort: Sort) {
	return `, chosen AS (SELECT * FROM cells WHERE ($9::text IS NULL OR cell=$9)),
items AS (
 SELECT 'post' AS kind,p.id,p.title,p.username,p.published_at AS "publishedAt",
 p.experience_date AS "experienceDate",p.cover,p.alt,c.id AS "placeId",c.name,
 c.context,c.lat AS latitude,c.lon AS longitude,
 (SELECT count(*)::int FROM vacation.bookmark b WHERE b.kind='post' AND b.target=p.id) AS saves,
 NULL::json AS attribution
 FROM chosen c JOIN vacation.public_post p ON p.place_id=c.id
 WHERE c.kind='community' AND ($8::text IS NULL OR left(p.experience_date,4)=$8)
 UNION ALL
 SELECT 'archive',a.id,NULL,NULL,NULL,NULL,a.url,a.alt,c.id,c.name,c.context,c.lat,c.lon,0,
 json_build_object('source',a.source,'credit',a.credit,'origin',a.origin,'license',a.license)
 FROM chosen c JOIN vacation.archive_item a ON a.place_id=c.id AND a.authorized
 WHERE c.kind='archive'
)
SELECT (SELECT count(*)::int FROM items) AS total,
 (SELECT count(DISTINCT "placeId")::int FROM items) AS places,
 ARRAY(SELECT row_to_json(i) FROM items i ORDER BY ${ORDER[sort]} LIMIT $10 OFFSET $11) AS items`;
}
