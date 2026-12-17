// Etapa 8 · Conteúdo inicial. Decisões de Matthew em 16/12/2026:
// - fotos do Wikimedia Commons pela ligação com o Wikidata: a imagem principal do item
//   (P18) e até 2 fotos da categoria do Commons dele (P373); sem Wikidata, sem foto;
// - licenças aceitas: domínio público, CC0, CC BY e CC BY-SA (sem NC nem ND);
// - resumo da Wikipédia em português, com link e licença;
// - área: Centro, Santa Teresa e Zona Sul do Rio;
// - fotos baixadas para db/archive/commons (fora do git) e gravadas no banco em 1280 px.
// Um lugar com foto de acervo aparece no mapa como acervo (RN-PLC-13 ajustada).
const { createHash } = require("node:crypto");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const PHOTOS_PER_PLACE = 3;
const WIDTH = 1280;
// Bairros oficiais: Centro e Santa Teresa (AP 1) e a Zona Sul (AP 2.1).
const NEIGHBORHOODS = [
	"Centro",
	"Santa Teresa",
	"Botafogo",
	"Catete",
	"Copacabana",
	"Cosme Velho",
	"Flamengo",
	"Gávea",
	"Glória",
	"Humaitá",
	"Ipanema",
	"Jardim Botânico",
	"Lagoa",
	"Laranjeiras",
	"Leblon",
	"Leme",
	"Rocinha",
	"São Conrado",
	"Urca",
	"Vidigal",
];

// Ids do OSM dentro dos bairros, para cruzar com os lugares já importados.
function areaQuery() {
	return `[out:json][timeout:300];
area["name"="Rio de Janeiro"]["boundary"="administrative"]["admin_level"="8"]->.rio;
rel(area.rio)["boundary"="administrative"]["admin_level"="10"]["name"~"^(${NEIGHBORHOODS.join("|")})$"];
map_to_area->.b;
foreach.b->.n(
 .n out tags;
 nwr(area.n)["wikidata"];
 out ids;
);`;
}
function inArea(data) {
	const ids = new Set();
	const found = new Set();
	for (const e of data.elements ?? []) {
		if (e.type === "area") found.add(e.tags?.name);
		else ids.add(`${e.type}/${e.id}`);
	}
	return { ids, neighborhoods: [...found].sort() };
}

// Commons descreve a licença em texto livre; só passam as quatro famílias aceitas.
function license(meta) {
	const short = String(meta?.LicenseShortName?.value ?? "")
		.replace(/<[^>]*>/g, "")
		.trim();
	if (/^(public domain|pd\b|pdm)/i.test(short)) return "Domínio público";
	if (/^cc0(\s+1\.0)?$/i.test(short)) return "CC0 1.0";
	const cc = short.match(
		/^cc[\s-]+(by(?:-sa)?)[\s-]+(\d\.\d)(?:[\s-]+[a-z-]+)?$/i,
	);
	if (!cc) return null;
	return `CC ${cc[1].toUpperCase()} ${cc[2]}`;
}
// Autor em texto: o Commons devolve HTML com links para a página do usuário.
function credit(meta) {
	const raw = String(meta?.Artist?.value ?? meta?.Credit?.value ?? "");
	const text = raw
		.replace(/<[^>]*>/g, " ")
		.replace(/&amp;/g, "&")
		.replace(/&quot;/g, '"')
		.replace(/&#0?39;/g, "'")
		.replace(/&nbsp;/g, " ")
		.replace(/&[a-z]+;/g, " ")
		.replace(/\s+/g, " ")
		.trim();
	return text ? text.slice(0, 200) : null;
}
// Escolhe as fotos de um lugar: P18 primeiro, depois a categoria, sem repetir.
function choose(candidates, info) {
	const chosen = [];
	for (const title of candidates) {
		const i = info.get(title);
		if (!i || chosen.some((c) => c.title === title)) continue;
		if (i.mime !== "image/jpeg" || !(i.width >= 640) || !i.thumburl) continue;
		const lic = license(i.extmetadata);
		const by = credit(i.extmetadata);
		if (!lic || !by) continue;
		chosen.push({
			title,
			file: `${createHash("sha1").update(title).digest("hex").slice(0, 20)}.jpg`,
			thumb: i.thumburl,
			origin: i.descriptionurl,
			credit: by,
			license: lic,
		});
		if (chosen.length === PHOTOS_PER_PLACE) break;
	}
	return chosen;
}
// Cada foto fica em um lugar só. A principal (P18) é do primeiro lugar com aquele item;
// uma foto de categoria não entra se já for de outro lugar. Evita o mesmo lugar
// duplicado no OSM com as mesmas fotos e a foto de um lugar na categoria de outro.
// places: [{ osmId, main, titles }] na ordem; devolve Map osmId → fotos escolhidas.
function assign(places, info) {
	const owner = new Map();
	for (const p of places)
		if (p.main && !owner.has(p.main)) owner.set(p.main, p.osmId);
	const used = new Set();
	const result = new Map();
	for (const p of places) {
		const free = p.titles.filter(
			(t) => !used.has(t) && (owner.get(t) ?? p.osmId) === p.osmId,
		);
		const photos = choose(free, info);
		for (const photo of photos) used.add(photo.title);
		result.set(p.osmId, photos);
	}
	return result;
}
// Primeiro parágrafo do artigo, cortado numa frase se passar de 1500 caracteres.
function summary(extract) {
	const first = String(extract ?? "")
		.split(/\n+/)
		.map((p) => p.trim())
		.find((p) => p.length > 40);
	if (!first) return null;
	if (first.length <= 1500) return first;
	const cut = first.slice(0, 1500);
	const end = cut.lastIndexOf(". ");
	return end > 200 ? cut.slice(0, end + 1) : `${cut.slice(0, 1497)}...`;
}

// Grava o que archive-fetch baixou. Repetir não duplica: cada foto é única por título
// no Commons, e fotos que saíram do arquivo saem do banco.
async function importArchive(client, manifest, dir, sharp) {
	await client.query("SET LOCAL search_path=vacation,public");
	const kept = [];
	let photos = 0;
	let wikis = 0;
	let missing = 0;
	for (const p of manifest.places) {
		const [place] = (
			await client.query("SELECT id,name FROM place WHERE osm_id=$1", [p.osmId])
		).rows;
		if (!place) {
			missing++;
			continue;
		}
		for (const photo of p.photos) {
			const id = `wm-${photo.file.slice(0, -4)}`;
			const bytes = await sharp(readFileSync(join(dir, photo.file)))
				.rotate()
				.resize(WIDTH, WIDTH, { fit: "inside", withoutEnlargement: true })
				.jpeg({ quality: 82 })
				.toBuffer();
			await client.query(
				`INSERT INTO archive_item VALUES ($1,$2,'Wikimedia Commons',$3,$4,$5,$6,$7,$8,true)
 ON CONFLICT (id) DO UPDATE SET place_id=excluded.place_id,credit=excluded.credit,
  origin=excluded.origin,license=excluded.license,alt=excluded.alt`,
				[
					id,
					place.id,
					photo.title,
					photo.credit,
					photo.origin,
					photo.license,
					`/api/community/archive/${id}`,
					place.name,
				],
			);
			await client.query(
				`INSERT INTO archive_photo VALUES ($1,$2)
 ON CONFLICT (item_id) DO UPDATE SET bytes=excluded.bytes`,
				[id, bytes],
			);
			kept.push(id);
			photos++;
		}
		if (p.wiki) {
			await client.query(
				`INSERT INTO place_wiki(place_id,title,extract,url) VALUES ($1,$2,$3,$4)
 ON CONFLICT (place_id) DO UPDATE SET title=excluded.title,extract=excluded.extract,
  url=excluded.url,fetched_at=now()`,
				[place.id, p.wiki.title, p.wiki.extract, p.wiki.url],
			);
			wikis++;
		}
	}
	const gone = await client.query(
		`WITH old AS (SELECT id FROM archive_item WHERE id LIKE 'wm-%' AND NOT id=ANY($1)),
 photo AS (DELETE FROM archive_photo WHERE item_id IN (SELECT id FROM old))
 DELETE FROM archive_item WHERE id IN (SELECT id FROM old)`,
		[kept],
	);
	return { photos, wikis, missing, removed: gone.rowCount };
}

module.exports = {
	NEIGHBORHOODS,
	PHOTOS_PER_PLACE,
	WIDTH,
	areaQuery,
	inArea,
	license,
	credit,
	choose,
	assign,
	summary,
	importArchive,
};
