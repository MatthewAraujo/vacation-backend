const { Client } = require("pg");
const { startApplication } = require("../../dist/application");
const { Viewport } = require("../../dist/core/geo/viewport");
const { spatial, groups } = require("../../dist/exploration/infra/spatial");
const assert = require("node:assert/strict");

async function run() {
	const host = process.env.VACATION_SOCKET;
	assert(/^\/tmp\/vacation-\w+\/socket$/.test(host));
	const db = new Client({ host, database: "vacation_test", user: "postgres" });
	await db.connect();
	const app = await startApplication(0);
	try {
		await db.query(`INSERT INTO vacation.place SELECT 'bench'||i,'Demo','Rio',
 ST_Point(-43.20+mod(i,100)*0.0004,-22.94+(i/100)*0.0003,4326),true FROM generate_series(0,9999)i;
 INSERT INTO vacation.archive_item SELECT id,id,'demo',id,'demo','demo','demo','demo','demo',true
 FROM vacation.place WHERE id LIKE 'bench%';
 ANALYZE vacation.place; ANALYZE vacation.archive_item; ANALYZE vacation.post; ANALYZE vacation.media;`);
		const base = await app.getUrl();
		for (const [name, west, south, east, north, zoom, expected] of [
			["world", -180, -90, 180, 90, 0, 10006],
			["dense", -43.21, -22.95, -43.15, -22.9, 10, 10003],
			["empty", 10, 1, 20, 2, 8, 0],
			["dateline", 170, -10, -170, 10, 4, 3],
		]) {
			const bounds = { west, south, east, north };
			const { sql, args } = spatial({ viewport: new Viewport(bounds), zoom });
			const plan = await db.query(
				`EXPLAIN (ANALYZE,BUFFERS) ${sql}${groups}`,
				args,
			);
			console.log(name, plan.rows.map((r) => r["QUERY PLAN"]).join("\n"));
			const query = new URLSearchParams({ ...bounds, zoom });
			for (const path of ["map", "gallery"]) {
				const times = [];
				let bytes;
				for (let i = 0; i < 6; i++) {
					const start = performance.now();
					const response = await fetch(`${base}/exploration/${path}?${query}`);
					const body = await response.text();
					if (i) times.push(performance.now() - start);
					assert.equal(response.status, 200);
					bytes = Buffer.byteLength(body);
					const data = JSON.parse(body);
					if (path === "map")
						assert.equal(
							data.markers.reduce(
								(n, m) =>
									n +
									(m.publicPostCount || 0) +
									(m.archivePlaceCount || 0) +
									Number(m.kind === "archive"),
								0,
							),
							expected,
						);
				}
				console.log(
					"RESULT",
					name,
					path,
					"medianMs",
					times.sort((a, b) => a - b)[2].toFixed(2),
					"bytes",
					bytes,
				);
			}
		}
	} finally {
		await app.close();
		await db.end();
	}
}
run();
