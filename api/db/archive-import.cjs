// Grava no banco o acervo baixado por archive-fetch.cjs (etapa 8).
// Rode depois de osm:import, que liga cada lugar ao Wikidata.
// Uso: node db/archive-import.cjs
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { Client } = require("pg");
const sharp = require("sharp");
const { importArchive } = require("./commons.cjs");
const dir = join(__dirname, "archive", "commons");
(async () => {
	const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));
	const socket = process.env.VACATION_SOCKET;
	const client = socket
		? new Client({ host: socket, user: "postgres", database: "vacation_test" })
		: new Client({ connectionString: process.env.VACATION_DATABASE_URL });
	if (!socket && !process.env.VACATION_DATABASE_URL)
		throw Error("Defina VACATION_DATABASE_URL");
	await client.connect();
	try {
		await client.query("BEGIN");
		const result = await importArchive(client, manifest, dir, sharp);
		await client.query("COMMIT");
		console.log(JSON.stringify(result));
	} catch (e) {
		await client.query("ROLLBACK");
		throw e;
	} finally {
		await client.end();
	}
})().catch((e) => {
	console.error(e.message);
	process.exit(1);
});
