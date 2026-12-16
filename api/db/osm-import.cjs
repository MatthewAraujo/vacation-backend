// Grava no banco os lugares de um arquivo baixado por osm-fetch.cjs.
// Uso: node db/osm-import.cjs [arquivo.json] [--force]
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { Client } = require("pg");
const { parse, importPlaces } = require("./osm.cjs");
const args = process.argv.slice(2);
const file = resolve(
	args.find((a) => !a.startsWith("--")) ?? `${__dirname}/osm/rio.json`,
);
const force = args.includes("--force");
(async () => {
	const rows = parse(JSON.parse(readFileSync(file, "utf8")));
	const socket = process.env.VACATION_SOCKET;
	const client = socket
		? new Client({ host: socket, user: "postgres", database: "vacation_test" })
		: new Client({ connectionString: process.env.VACATION_DATABASE_URL });
	if (!socket && !process.env.VACATION_DATABASE_URL)
		throw Error("Defina VACATION_DATABASE_URL");
	await client.connect();
	try {
		await client.query("BEGIN");
		const result = await importPlaces(client, rows, { force });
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
