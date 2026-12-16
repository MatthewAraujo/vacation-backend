// Importação de lugares do OpenStreetMap (RN-PLC-12 e RN-PLC-13).
// Decisões de Matthew em 16/12/2026: pontos de visita, região metropolitana do Rio,
// reimportação atualiza o que não foi corrigido por moderador.

// Municípios da Região Metropolitana do Rio de Janeiro (Lei Complementar estadual 184/2018).
const MUNICIPALITIES = [
	"Rio de Janeiro",
	"Belford Roxo",
	"Cachoeiras de Macacu",
	"Duque de Caxias",
	"Guapimirim",
	"Itaboraí",
	"Itaguaí",
	"Japeri",
	"Magé",
	"Maricá",
	"Mesquita",
	"Nilópolis",
	"Niterói",
	"Nova Iguaçu",
	"Paracambi",
	"Petrópolis",
	"Queimados",
	"Rio Bonito",
	"São Gonçalo",
	"São João de Meriti",
	"Seropédica",
	"Tanguá",
];

// Ordem importa: a primeira regra que casar define a categoria.
const RULES = [
	["beach", (t) => t.natural === "beach"],
	[
		"nature",
		(t) =>
			["peak", "waterfall", "cave_entrance"].includes(t.natural) ||
			t.waterway === "waterfall" ||
			t.leisure === "nature_reserve",
	],
	["trails", (t) => t.route === "hiking"],
	["parks", (t) => t.leisure === "park"],
	[
		"culture",
		(t) =>
			["museum", "gallery"].includes(t.tourism) ||
			["theatre", "arts_centre"].includes(t.amenity),
	],
	[
		"history",
		(t) =>
			[
				"monument",
				"memorial",
				"fort",
				"castle",
				"ruins",
				"archaeological_site",
				"building",
				"church",
			].includes(t.historic) ||
			(t.amenity === "place_of_worship" && Boolean(t.heritage)),
	],
	["sights", (t) => ["attraction", "viewpoint"].includes(t.tourism)],
];

function category(tags) {
	for (const [id, test] of RULES) if (test(tags)) return id;
	return null;
}

function query() {
	const names = MUNICIPALITIES.join("|");
	return `[out:json][timeout:600];
area["ISO3166-2"="BR-RJ"]["admin_level"="4"]->.rj;
rel(area.rj)["boundary"="administrative"]["admin_level"="8"]["name"~"^(${names})$"];
map_to_area->.munis;
foreach.munis->.m(
 .m out tags;
 (
  nwr(area.m)["name"]["tourism"~"^(attraction|viewpoint|museum|gallery)$"];
  nwr(area.m)["name"]["historic"~"^(monument|memorial|fort|castle|ruins|archaeological_site|building|church)$"];
  nwr(area.m)["name"]["amenity"~"^(theatre|arts_centre)$"];
  nwr(area.m)["name"]["amenity"="place_of_worship"]["heritage"];
  nwr(area.m)["name"]["natural"~"^(beach|peak|waterfall|cave_entrance)$"];
  nwr(area.m)["name"]["waterway"="waterfall"];
  nwr(area.m)["name"]["leisure"~"^(park|nature_reserve)$"];
  rel(area.m)["name"]["route"="hiking"];
 );
 out center tags;
);`;
}

// Resposta do Overpass -> lugares. Cada área de município vem antes dos seus elementos.
function parse(data) {
	const rows = new Map();
	let municipality = null;
	for (const e of data.elements ?? []) {
		if (e.type === "area") {
			municipality = e.tags?.name ?? null;
			continue;
		}
		const tags = e.tags ?? {};
		const name = (tags["name:pt"] ?? tags.name ?? "").trim();
		const lat = e.lat ?? e.center?.lat;
		const lon = e.lon ?? e.center?.lon;
		const cat = category(tags);
		const osmId = `${e.type}/${e.id}`;
		if (!name || !municipality || !cat || rows.has(osmId)) continue;
		if (!(lat >= -90 && lat <= 90 && lon >= -180 && lon < 180)) continue;
		const suburb = (tags["addr:suburb"] ?? "").trim();
		// Etapa 8: a ligação com o Wikidata traz fotos do Commons e o resumo da Wikipédia.
		const wikidata = /^Q[0-9]+$/.test(tags.wikidata ?? "")
			? tags.wikidata
			: null;
		rows.set(osmId, {
			osmId,
			name: name.slice(0, 180),
			context:
				suburb && suburb !== municipality
					? `${suburb}, ${municipality}`
					: `${municipality}, RJ`,
			lat,
			lon,
			category: cat,
			wikidata,
		});
	}
	return [...rows.values()];
}

// Grava no banco dentro da transação de quem chama. Idempotente: a chave é o osm_id.
async function importPlaces(client, rows, { force = false } = {}) {
	await client.query("SET LOCAL search_path=vacation,public");
	await client.query("LOCK TABLE place IN SHARE ROW EXCLUSIVE MODE");
	const active = Number(
		(
			await client.query(
				"SELECT count(*) n FROM place WHERE origin='osm' AND osm_missing_at IS NULL",
			)
		).rows[0].n,
	);
	// Um download incompleto não pode tirar do ar a base inteira.
	if (!force && active && rows.length < active * 0.8)
		throw Error(
			`A importação trouxe ${rows.length} lugares contra ${active} atuais. Confira o arquivo ou use --force.`,
		);
	await client.query(`CREATE TEMP TABLE incoming(
 osm_id text PRIMARY KEY, name text, context text, lon float8, lat float8, category text,
 wikidata text
) ON COMMIT DROP`);
	await client.query(
		`INSERT INTO incoming SELECT * FROM jsonb_to_recordset($1::jsonb)
 AS r(osm_id text,name text,context text,lon float8,lat float8,category text,wikidata text)`,
		[
			JSON.stringify(
				rows.map((r) => ({
					osm_id: r.osmId,
					name: r.name,
					context: r.context,
					lon: r.lon,
					lat: r.lat,
					category: r.category,
					wikidata: r.wikidata ?? null,
				})),
			),
		],
	);
	const result = (
		await client.query(`WITH upsert AS (
 INSERT INTO place AS l(id,name,context,point,visible,origin,osm_id,wikidata)
 SELECT 'osm-'||replace(osm_id,'/','-'),name,context,ST_Point(lon,lat,4326),true,'osm',osm_id,wikidata FROM incoming
 ON CONFLICT (osm_id) DO UPDATE SET
  wikidata=excluded.wikidata,
  name=CASE WHEN l.corrected_at IS NULL THEN excluded.name ELSE l.name END,
  context=CASE WHEN l.corrected_at IS NULL THEN excluded.context ELSE l.context END,
  -- Área sensível: o ponto público é a célula; o exato não vem do OSM de novo.
  point=CASE WHEN l.corrected_at IS NULL AND NOT l.sensitive THEN excluded.point ELSE l.point END,
  -- Lugar unido a outro continua fora do ar.
  visible=(l.visible OR l.osm_missing_at IS NOT NULL) AND l.merged_into IS NULL,
  osm_missing_at=NULL
 WHERE l.wikidata IS DISTINCT FROM excluded.wikidata
  OR (l.corrected_at IS NULL AND (l.name,l.context)<>(excluded.name,excluded.context))
  OR (l.corrected_at IS NULL AND NOT l.sensitive AND NOT ST_Equals(l.point,excluded.point))
  OR l.osm_missing_at IS NOT NULL
 RETURNING (xmax=0) AS inserted
), gone AS (
 UPDATE place l SET visible=false,osm_missing_at=now()
 WHERE origin='osm' AND osm_missing_at IS NULL AND visible
  AND NOT EXISTS (SELECT FROM incoming i WHERE i.osm_id=l.osm_id)
  AND NOT EXISTS (SELECT FROM post p WHERE p.place_id=l.id)
 RETURNING 1
)
SELECT (SELECT count(*) FILTER (WHERE inserted) FROM upsert)::int inserted,
 (SELECT count(*) FILTER (WHERE NOT inserted) FROM upsert)::int updated,
 (SELECT count(*) FROM gone)::int removed`)
	).rows[0];
	// Categoria: acrescenta a do OSM, nunca remove (pode ter sido corrigida).
	await client.query(`INSERT INTO place_category
 SELECT l.id,i.category FROM incoming i JOIN place l ON l.osm_id=i.osm_id
 ON CONFLICT DO NOTHING`);
	return { received: rows.length, ...result };
}

module.exports = { MUNICIPALITIES, category, query, parse, importPlaces };
