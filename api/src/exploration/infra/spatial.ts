import type { MapQuery } from "../application/map-reader";

// Especificação 0.2: até 60 lugares na região, cada um volta como marcador.
// Acima disso, os lugares voltam agrupados em células de 60 px.
export const MARKER_LIMIT = 60;
export const CELL_PX = 60;

// Canonical longitudes use [-180,180). Include -180 on a window ending at +180.
export function spatial({ viewport, zoom, categoryId }: MapQuery) {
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
	const args = [w, s, e, n, categoryId ?? null, size, span];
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
 FROM vacation.discovery d WHERE ${area}
 AND ST_Y(point) BETWEEN $2 AND $4
 AND ST_X(point)+CASE WHEN ST_X(point)<$1 THEN 360 ELSE 0 END
 BETWEEN $1 AND CASE WHEN $1>$3 THEN $3+360 ELSE $3 END
 ${category}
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
FROM cells WHERE ($8::text IS NULL OR cell=$8)
ORDER BY distance,name,id LIMIT $9 OFFSET $10`;
