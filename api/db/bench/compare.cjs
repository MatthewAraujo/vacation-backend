const { Pool } = require("pg");
const { PrismaClient } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");
const assert = require("node:assert/strict");
async function main() {
	const host = process.env.VACATION_SOCKET;
	assert(host?.startsWith("/tmp/vacation-"));
	const config = { host, user: "postgres", database: "vacation_test" };
	const pool = new Pool(config);
	const orm = new PrismaClient({ adapter: new PrismaPg(config) });
	try {
		await pool.query(`CREATE TABLE sample AS SELECT i AS id,ST_SetSRID(ST_Point(-180+mod(i,360)*1.0, -89+mod(i/360,179)*1.0),4326) AS point FROM generate_series(0,64439) i;
 CREATE INDEX sample_geo ON sample USING gist(point); ANALYZE sample;`);
		for (const [west, east] of [
			[-48, -38],
			[175, -175],
		]) {
			const filter =
				west < east
					? "point && ST_MakeEnvelope($1,-25,$2,-15,4326)"
					: "point && ST_MakeEnvelope($1,-25,180,-15,4326) OR point && ST_MakeEnvelope(-180,-25,$2,-15,4326)";
			const sql = `SELECT id FROM sample WHERE ${filter} ORDER BY id`;
			const args = [west, east];
			const direct = (await pool.query(sql, args)).rows;
			const prisma = await orm.$queryRawUnsafe(sql, ...args);
			assert.deepEqual(direct, prisma);
			assert.equal(direct.length, 121);
			console.log({ west, east, pg: direct.length, prisma: prisma.length });
			console.log(
				(await pool.query(`EXPLAIN (ANALYZE,BUFFERS) ${sql}`, args)).rows
					.map((r) => r["QUERY PLAN"])
					.join("\n"),
			);
		}
	} finally {
		await orm.$disconnect();
		await pool.end();
	}
}
main().catch((e) => {
	console.error(e);
	process.exitCode = 1;
});
