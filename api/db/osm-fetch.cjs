// Baixa do Overpass os lugares da região metropolitana do Rio para um arquivo.
// Uso: node db/osm-fetch.cjs [saida.json]   (padrão: db/osm/rio.json)
const { mkdirSync, writeFileSync } = require("node:fs");
const { dirname, resolve } = require("node:path");
const { query, parse } = require("./osm.cjs");
const out = resolve(process.argv[2] ?? `${__dirname}/osm/rio.json`);
const endpoint =
	process.env.VACATION_OVERPASS_URL ??
	"https://overpass-api.de/api/interpreter";
async function download() {
	// O Overpass público recusa quando está cheio (429, 502, 503, 504): espera e tenta de novo.
	for (let attempt = 0, wait = 30; ; attempt++, wait *= 2) {
		const response = await fetch(endpoint, {
			method: "POST",
			headers: {
				"content-type": "application/x-www-form-urlencoded",
				"user-agent": "vacation-places-import/1.0",
			},
			body: new URLSearchParams({ data: query() }),
			signal: AbortSignal.timeout(15 * 60 * 1000),
		});
		if (response.ok) return response;
		const busy = [429, 502, 503, 504].includes(response.status);
		if (!busy || attempt === 5)
			throw Error(
				`Overpass respondeu ${response.status}: ${(await response.text()).slice(0, 300)}`,
			);
		console.error(
			`Overpass ocupado (${response.status}); nova tentativa em ${wait} s`,
		);
		await new Promise((r) => setTimeout(r, wait * 1000));
	}
}
(async () => {
	const response = await download();
	const data = await response.json();
	// O Overpass devolve 200 com "remark" quando estoura tempo ou memória: o arquivo estaria incompleto.
	if (data.remark) throw Error(`Overpass: ${data.remark}`);
	const areas = data.elements.filter((e) => e.type === "area").length;
	const places = parse(data).length;
	mkdirSync(dirname(out), { recursive: true });
	writeFileSync(out, JSON.stringify(data));
	console.log(`${out}: ${areas} municípios, ${places} lugares`);
})().catch((e) => {
	console.error(e.message);
	process.exit(1);
});
