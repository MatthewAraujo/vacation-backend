// Etapa 3, critério 2 (Especificação 0.2): 95% das consultas do mapa abaixo de 300 ms
// com 100 mil publicações. Roda só em banco descartável (scripts/db-test.sh).
const { Client } = require("pg");
const { startApplication } = require("../../dist/application");
const assert = require("node:assert/strict");

const POSTS = 100_000;
const PLACES = 20_000;
const RIO_PLACES = 16_000;
const LIMIT_MS = 300;

// Sorteio reproduzível para as janelas consultadas.
function random(seed) {
	let state = seed;
	return () => {
		state = (state * 1103515245 + 12345) % 2147483648;
		return state / 2147483648;
	};
}

function percentile(values, p) {
	const sorted = [...values].sort((a, b) => a - b);
	return sorted[
		Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)
	];
}

// Janela de uma tela de 1440 x 900 px no zoom dado, centrada no ponto.
function window(lon, lat, zoom) {
	const width = Math.min(360, (1440 / 256) * (360 / 2 ** zoom));
	const height = Math.min(170, (900 / 256) * (360 / 2 ** zoom));
	let west = lon - width / 2;
	let east = lon + width / 2;
	if (width >= 360) [west, east] = [-180, 180];
	if (west < -180) west += 360;
	if (east > 180) east -= 360;
	const south = Math.max(-85, lat - height / 2);
	const north = Math.min(85, lat + height / 2);
	return {
		west: +west.toFixed(6),
		east: +east.toFixed(6),
		south: +south.toFixed(6),
		north: +north.toFixed(6),
	};
}

async function run() {
	const host = process.env.VACATION_SOCKET;
	assert(/^\/tmp\/vacation-\w+\/socket$/.test(host));
	const db = new Client({ host, database: "vacation_test", user: "postgres" });
	await db.connect();
	const started = performance.now();
	await db.query(`SET search_path=vacation,public; SELECT setseed(0.2026);
INSERT INTO place SELECT 'b'||i,'Bench '||i,'Teste',
 CASE WHEN i<${RIO_PLACES}
  THEN ST_Point(-43.8+random()*0.7,-23.1+random()*0.35,4326)
  ELSE ST_Point(-179.99+random()*359.98,-60+random()*130,4326) END,true
FROM generate_series(0,${PLACES - 1}) i;
INSERT INTO place_category SELECT id,'nature' FROM place WHERE id LIKE 'b%' AND random()<0.3;
INSERT INTO post SELECT 'bp'||i,'b'||floor(power(random(),2)*${PLACES})::int,'a',null,null,null,
 now()-random()*interval '365 days',true FROM generate_series(0,${POSTS - 1}) i;
INSERT INTO media SELECT id,1,'https://example.invalid/'||id||'.jpg','Foto de teste' FROM post WHERE id LIKE 'bp%';
ANALYZE;`);
	const total = (
		await db.query("SELECT count(*)::int n FROM vacation.public_post")
	).rows[0].n;
	console.log(
		`Carga: ${PLACES} lugares, ${total} publicações públicas em ${((performance.now() - started) / 1000).toFixed(1)} s`,
	);
	assert(total >= POSTS);

	const app = await startApplication(0);
	const base = await app.getUrl();
	try {
		// O total do mundo também confere com 100 mil publicações.
		const world = await (
			await fetch(
				`${base}/exploration/map?west=-180&east=180&south=-85&north=85&zoom=1`,
			)
		).json();
		const worldPosts = world.markers.reduce(
			(n, m) => n + (m.publicPostCount ?? 0),
			0,
		);
		const expectedWorld = (
			await db.query(`SELECT count(*)::int n FROM vacation.public_post p
 JOIN vacation.place l ON l.id=p.place_id WHERE ST_Y(l.point) BETWEEN -85 AND 85`)
		).rows[0].n;
		assert.equal(worldPosts, expectedWorld);
		console.log(`Soma dos grupos no mundo: ${worldPosts} = ${expectedWorld}`);

		const next = random(16122026);
		const requests = [];
		for (let i = 0; i < 400; i++) {
			const rio = next() < 0.75;
			const zoom = rio ? 10 + Math.floor(next() * 7) : Math.floor(next() * 6);
			const lon = rio ? -43.8 + next() * 0.7 : -179 + next() * 358;
			const lat = rio ? -23.1 + next() * 0.35 : -60 + next() * 130;
			const params = { ...window(lon, lat, zoom), zoom };
			if (next() < 0.25) params.categoryId = "nature";
			requests.push(new URLSearchParams(params).toString());
		}
		const results = {};
		const samples = [];
		for (const path of ["map", "gallery"]) {
			for (const q of requests.slice(0, 20))
				await (await fetch(`${base}/exploration/${path}?${q}`)).text();
			const times = [];
			for (const q of requests) {
				const start = performance.now();
				const response = await fetch(
					`${base}/exploration/${path}?${q}${path === "gallery" ? "&limit=20" : ""}`,
				);
				await response.text();
				times.push(performance.now() - start);
				samples.push([performance.now() - start, path, q]);
				assert.equal(response.status, 200, q);
			}
			results[path] = {
				p50: percentile(times, 50),
				p95: percentile(times, 95),
				max: Math.max(...times),
			};
			console.log(
				`RESULT ${path} n=${times.length} p50=${results[path].p50.toFixed(1)}ms p95=${results[path].p95.toFixed(1)}ms max=${results[path].max.toFixed(1)}ms`,
			);
		}
		for (const [ms, path, q] of samples.sort((a, b) => b[0] - a[0]).slice(0, 8))
			console.log(`LENTA ${ms.toFixed(0)}ms ${path} ${q}`);
		const byZoom = {};
		for (const [ms, path, q] of samples) {
			if (path !== "map") continue;
			const z = new URLSearchParams(q).get("zoom");
			byZoom[z] = byZoom[z] ?? [];
			byZoom[z].push(ms);
		}
		for (const [z, t] of Object.entries(byZoom))
			console.log(
				`ZOOM ${z} n=${t.length} p50=${percentile(t, 50).toFixed(0)} p95=${percentile(t, 95).toFixed(0)}`,
			);
		assert(
			results.map.p95 < LIMIT_MS,
			`p95 do mapa ${results.map.p95.toFixed(1)} ms passa de ${LIMIT_MS} ms`,
		);
		console.log(`Critério atendido: p95 do mapa abaixo de ${LIMIT_MS} ms`);
	} finally {
		await app.close();
		await db.end();
	}
}
run().catch((error) => {
	console.error(error);
	process.exit(1);
});
