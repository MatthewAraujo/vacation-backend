// Baixa o acervo inicial (etapa 8) para db/archive/commons, fora do git:
// 1. Overpass: lugares com Wikidata nos bairros do Centro, Santa Teresa e Zona Sul;
// 2. Wikidata: imagem principal (P18), categoria do Commons (P373) e artigo em português;
// 3. Commons: licença, autor e miniatura de 1280 px de cada foto aceita;
// 4. Wikipédia: primeiro parágrafo do artigo.
// Uso: node db/archive-fetch.cjs   (precisa de db/osm/rio.json, de pnpm osm:fetch)
const {
	existsSync,
	mkdirSync,
	readFileSync,
	writeFileSync,
} = require("node:fs");
const { join } = require("node:path");
const { parse } = require("./osm.cjs");
const { areaQuery, inArea, assign, summary } = require("./commons.cjs");

const dir = join(__dirname, "archive", "commons");
// Política da Wikimedia: o user-agent identifica o projeto e traz um contato.
const agent =
	"vacation-places-import/1.0 (https://github.com/MatthewAraujo/vacation-backend)";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Servidores públicos: um pedido por vez, e espera crescente quando pedem calma.
async function get(url, init = {}) {
	for (let attempt = 0, wait = 5; ; attempt++, wait *= 2) {
		const r = await fetch(url, {
			...init,
			headers: { "user-agent": agent, ...init.headers },
			signal: AbortSignal.timeout(10 * 60 * 1000),
		});
		if (r.ok) return r;
		if (![429, 502, 503, 504].includes(r.status) || attempt === 8)
			throw Error(`${new URL(url).host} respondeu ${r.status}`);
		const retry = Number(r.headers.get("retry-after"));
		const seconds = retry > 0 ? retry : wait;
		console.error(
			`${new URL(url).host} respondeu ${r.status}; nova tentativa em ${seconds} s`,
		);
		await sleep(seconds * 1000);
	}
}
async function api(host, params) {
	// Só leitura: maxlag serve a robôs que editam, então não é usado aqui.
	const q = new URLSearchParams({
		format: "json",
		formatversion: "2",
		...params,
	});
	const body = await (await get(`https://${host}/w/api.php?${q}`)).json();
	if (body.error) throw Error(`${host}: ${body.error.info}`);
	// O Commons responde 429 a clientes sem contato quando os pedidos vêm rápido.
	await sleep(1500);
	return body;
}
const chunks = (list, n) =>
	Array.from({ length: Math.ceil(list.length / n) }, (_, i) =>
		list.slice(i * n, i * n + n),
	);

(async () => {
	const rio = join(__dirname, "osm", "rio.json");
	if (!existsSync(rio)) throw Error("Rode antes pnpm osm:fetch.");
	const places = parse(JSON.parse(readFileSync(rio, "utf8"))).filter(
		(p) => p.wikidata,
	);

	const overpass = await get(
		process.env.VACATION_OVERPASS_URL ??
			"https://overpass-api.de/api/interpreter",
		{
			method: "POST",
			headers: { "content-type": "application/x-www-form-urlencoded" },
			body: new URLSearchParams({ data: areaQuery() }),
		},
	);
	const areaData = await overpass.json();
	if (areaData.remark) throw Error(`Overpass: ${areaData.remark}`);
	const { ids, neighborhoods } = inArea(areaData);
	const chosen = places.filter((p) => ids.has(p.osmId));
	console.log(
		`${neighborhoods.length} bairros, ${chosen.length} lugares com Wikidata`,
	);

	console.log("Wikidata…");
	// Wikidata, 50 itens por pedido.
	const items = new Map();
	for (const batch of chunks([...new Set(chosen.map((p) => p.wikidata))], 50)) {
		const { entities } = await api("www.wikidata.org", {
			action: "wbgetentities",
			ids: batch.join("|"),
			props: "claims|sitelinks",
			sitefilter: "ptwiki",
		});
		for (const [q, e] of Object.entries(entities ?? {})) {
			const value = (p) => e.claims?.[p]?.[0]?.mainsnak?.datavalue?.value;
			items.set(q, {
				image: value("P18"),
				category: value("P373"),
				article: e.sitelinks?.ptwiki?.title,
			});
		}
	}

	console.log(`${items.size} itens; categorias do Commons…`);
	// Candidatas: P18 e as primeiras fotos JPEG da categoria do Commons.
	const candidates = new Map();
	for (const p of chosen) {
		const item = items.get(p.wikidata);
		if (!item) continue;
		const list = item.image ? [`File:${item.image}`] : [];
		if (item.category) {
			const { query } = await api("commons.wikimedia.org", {
				action: "query",
				list: "categorymembers",
				cmtitle: `Category:${item.category}`,
				cmtype: "file",
				cmlimit: "20",
			});
			for (const m of query?.categorymembers ?? [])
				if (/\.jpe?g$/i.test(m.title)) list.push(m.title);
		}
		candidates.set(
			p.osmId,
			list.map((t) => t.replace(/_/g, " ")),
		);
	}

	console.log("Licenças e autores…");
	// Licença, autor e miniatura, 50 arquivos por pedido.
	const info = new Map();
	const titles = [...new Set([...candidates.values()].flat())];
	for (const batch of chunks(titles, 50)) {
		const { query } = await api("commons.wikimedia.org", {
			action: "query",
			prop: "imageinfo",
			titles: batch.join("|"),
			iiprop: "url|extmetadata|mime|size",
			iiurlwidth: "1280",
			iiextmetadatafilter: "LicenseShortName|Artist|Credit",
		});
		for (const page of query?.pages ?? [])
			if (page.imageinfo?.[0]) info.set(page.title, page.imageinfo[0]);
	}

	console.log("Wikipédia…");
	// Resumo da Wikipédia, 20 artigos por pedido.
	const wiki = new Map();
	const articles = [
		...new Set([...items.values()].map((i) => i.article).filter(Boolean)),
	];
	for (const batch of chunks(articles, 20)) {
		const { query } = await api("pt.wikipedia.org", {
			action: "query",
			prop: "extracts",
			exintro: "1",
			explaintext: "1",
			exlimit: "20",
			titles: batch.join("|"),
		});
		for (const page of query?.pages ?? []) {
			const text = summary(page.extract);
			if (text)
				wiki.set(page.title, {
					title: page.title,
					extract: text,
					url: `https://pt.wikipedia.org/wiki/${encodeURIComponent(page.title.replace(/ /g, "_"))}`,
				});
		}
	}

	console.log("Baixando fotos…");
	mkdirSync(dir, { recursive: true });
	const manifest = {
		generatedAt: new Date().toISOString(),
		neighborhoods,
		places: [],
	};
	let downloaded = 0;
	const assigned = assign(
		chosen.map((p) => {
			const image = items.get(p.wikidata)?.image;
			return {
				osmId: p.osmId,
				main: image ? `File:${image}`.replace(/_/g, " ") : null,
				titles: candidates.get(p.osmId) ?? [],
			};
		}),
		info,
	);
	for (const p of chosen) {
		const item = items.get(p.wikidata);
		const photos = assigned.get(p.osmId) ?? [];
		const article = item?.article && wiki.get(item.article);
		if (!photos.length && !article) continue;
		for (const photo of photos) {
			const path = join(dir, photo.file);
			if (existsSync(path)) continue;
			const r = await get(photo.thumb);
			writeFileSync(path, Buffer.from(await r.arrayBuffer()));
			downloaded++;
			await sleep(1500);
		}
		manifest.places.push({
			osmId: p.osmId,
			wikidata: p.wikidata,
			name: p.name,
			photos: photos.map(({ thumb, ...rest }) => rest),
			wiki: article || null,
		});
	}
	writeFileSync(join(dir, "manifest.json"), JSON.stringify(manifest, null, 1));
	const total = manifest.places.reduce((n, p) => n + p.photos.length, 0);
	console.log(
		`${manifest.places.length} lugares, ${total} fotos (${downloaded} baixadas agora), ` +
			`${manifest.places.filter((p) => p.wiki).length} resumos da Wikipédia`,
	);
})().catch((e) => {
	console.error(e.message);
	process.exit(1);
});
