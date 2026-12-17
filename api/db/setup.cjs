const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { Client } = require("pg");
async function setup() {
	const host = process.env.VACATION_SOCKET;
	if (!/^\/tmp\/vacation-\w+\/socket$/.test(host))
		throw Error("Use scripts/db-test.sh");
	const client = new Client({
		host,
		user: "postgres",
		database: "vacation_test",
	});
	await client.connect();
	try {
		await client.query("BEGIN");
		const catalog = process.argv[2] === "catalog";
		for (const file of [
			"migrations/001_read.sql",
			"migrations/002_identity.sql",
			"migrations/003_community.sql",
			"migrations/004_accounts.sql",
			"migrations/005_lifecycle.sql",
			"migrations/006_place_summary.sql",
			"migrations/007_places.sql",
			"migrations/008_pending_places.sql",
			"migrations/009_saves.sql",
			"migrations/010_moderation.sql",
			"migrations/011_wiki.sql",
			"migrations/012_access_log.sql",
			...(catalog ? [] : ["seed.sql", "seed.sql"]),
		]) {
			await client.query(readFileSync(join(__dirname, file), "utf8"));
		}
		if (catalog) await require("./catalog.cjs")(client);
		await client.query("COMMIT");
	} finally {
		await client.end();
	}
}
setup();
