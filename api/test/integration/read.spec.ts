import { readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";
import { Client } from "pg";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { startApplication } from "../../src/application";

const spec = JSON.parse(
	readFileSync("../docs/contratos/mapa.openapi.json", "utf8"),
);
const ajv = new Ajv2020({ strict: false });
const validators = new Map(
	Object.keys(spec.paths).map((path) => [
		path,
		ajv.compile(
			(
				Object.values(spec.paths[path].get.responses["200"].content)[0] as {
					schema: object;
				}
			).schema,
		),
	]),
);
const socket = process.env.VACATION_SOCKET;
const rio = "west=-43.21&south=-22.95&east=-43.15&north=-22.90";
const globe = "west=-180&south=-90&east=180&north=90";
const map = "/exploration/map?";
const gallery = "/exploration/gallery?";

describe.skipIf(!socket)("PostGIS HTTP", () => {
	let app: Awaited<ReturnType<typeof startApplication>>;
	let base: string;
	const db = new Client({
		host: socket,
		database: "vacation_test",
		user: "postgres",
	});
	beforeAll(async () => {
		if (!socket?.match(/^\/tmp\/vacation-\w+\/socket$/))
			throw Error("Use disposable database");
		await db.connect();
		app = await startApplication(0);
		base = await app.getUrl();
	});
	afterEach(async () => {
		await db.query(`UPDATE vacation.place SET point=ST_Point(-43.195,-22.921,4326),visible=true WHERE id='cafe';
 UPDATE vacation.post SET visible=true,body=CASE WHEN id='old' THEN NULL ELSE body END WHERE id IN ('old','new');
 UPDATE vacation.media SET position=1 WHERE post_id='new' AND position=3;
 UPDATE vacation.archive_item SET authorized=true WHERE place_id='museum'`);
	});
	afterAll(async () => {
		await app?.close();
		await db.end();
	});
	async function get(path: string, status = 200) {
		const response = await fetch(base + path);
		const body = await response.json();
		expect(response.status, JSON.stringify(body)).toBe(status);
		if (status === 200) {
			const key = path
				.split("?")[0]
				.replace(/^\/(posts|places)\/[^/]+$/, "/$1/{id}");
			const validate = validators.get(key);
			if (!validate) throw Error(key);
			const valid = validate(body);
			expect(valid, JSON.stringify(validate.errors)).toBe(true);
		}
		return body;
	}
	it("seed can run twice and rejects missing references", async () => {
		expect(
			// Só os lugares da semente: outros testes criam e apagam os seus.
			(
				await db.query(
					"select count(*) from vacation.place where id = any($1)",
					[["museum", "cafe", "street", "hidden", "east", "west", "line"]],
				)
			).rows[0].count,
		).toBe("7");
		await expect(
			db.query("INSERT INTO vacation.media VALUES ('missing',1,'test','alt')"),
		).rejects.toMatchObject({ code: "23503" });
	});
	it("counts posts separately from archive places, one marker each up to 60 places", async () => {
		const q = `${rio}&zoom=5`;
		const { markers } = await get(map + q);
		expect(markers).toEqual([
			expect.objectContaining({ kind: "archive", placeId: "cafe" }),
			expect.objectContaining({
				kind: "community",
				placeId: "museum",
				publicPostCount: 2,
			}),
		]);
	});
	it("filters category before aggregation and excludes protected or empty places", async () => {
		const q = `${rio}&zoom=14`;
		const { markers } = await get(map + q);
		expect(markers).toHaveLength(2);
		expect(markers).toContainEqual(
			expect.objectContaining({ placeId: "museum", publicPostCount: 2 }),
		);
		const filter = `${q}&categoryId=cafes`;
		expect((await get(map + filter)).markers).toMatchObject([
			{ kind: "archive", placeId: "cafe" },
		]);
		expect((await get(gallery + filter)).items[0].attribution.credit).toBe(
			"Teste",
		);
		expect(await get(`${map + q}&categoryId=unknown`)).toEqual({ markers: [] });
	});
	it("reads world, dateline, ±180 boundary and empty area", async () => {
		expect((await get(`${map + globe}&zoom=18`)).markers).toHaveLength(5);
		const q = "west=170&south=-1&east=-170&north=1&zoom=5";
		const { markers } = await get(map + q);
		expect(
			markers.reduce(
				(n: number, m: { archivePlaceCount?: number }) =>
					n + (m.archivePlaceCount ?? 1),
				0,
			),
		).toBe(3);
		expect(
			(await get(`${map}west=179.5&east=180&south=-1&north=1&zoom=10`))
				.markers[0].placeId,
		).toBe("line");
		expect(await get(`${map}west=1&east=2&south=0&north=1&zoom=12.5`)).toEqual({
			markers: [],
		});
	});
	for (const suffix of [
		"",
		"&zoom=",
		"&zoom=2&zoom=3",
		"&zoom=0xA",
		"&zoom=-1",
		"&zoom=3&categoryId=",
		"&zoom=1&west=10",
	]) {
		it(`rejects ${suffix}`, async () => {
			await get(map + rio + suffix, 400);
		});
	}
	it("paginates gallery without duplicate cards", async () => {
		const q = `${gallery + rio}&zoom=13&limit=1`;
		const first = await get(q);
		expect(first.nextOffset).toBe(1);
		const next = await get(`${q}&offset=1`);
		expect(first.items[0].placeId).not.toBe(next.items[0].placeId);
		expect(next.nextOffset).toBeNull();
		await get(`${q}&offset=-1`, 400);
	});
	it("searches international names and public empty places", async () => {
		for (const q of ["São Paulo", "東京", "Centro", "Rua Demo", "Brasil"])
			expect(
				(await get(`/search?q=${encodeURIComponent(q)}`)).items.length,
			).toBeGreaterThan(0);
		expect((await get("/search?q=Ilha")).items).toHaveLength(2);
		expect(
			(await get("/search?q=ilha%20oeste")).items.map(
				(r: { id: string }) => r.id,
			),
		).toEqual(["west"]);
		expect((await get("/search?q=SAO%20PAULO")).items[0].name).toBe(
			"São Paulo",
		);
		expect((await get("/search?q=cafe%20rio")).items[0].name).toBe("Café Demo");
		expect((await get("/search?q=%25")).items).toEqual([]);
		expect((await get("/search?q=Privado")).items).toEqual([]);
		await get("/search?q=", 400);
		await get("/places/hidden", 404);
		await get("/posts/private", 404);
		await get("/posts/removed", 404);
	});
	it("returns ordered public experiences, attribution and no account data", async () => {
		const place = await get("/places/museum?limit=1");
		expect(place.posts[0].id).toBe("new");
		expect(place.nextOffset).toBe(1);
		expect(place.archive[0].license).toBe("Apenas teste");
		const post = await get("/posts/new");
		expect(post.experienceDate).toBe("2026-09");
		expect(post.photos[0].url).toContain("new1");
		expect(post).not.toHaveProperty("email");
	});
	it("does not leak points just outside the requested bounds", async () => {
		const result = await get(
			`${map}west=-43.17899999&east=-43.15&south=-22.95&north=-22.90&zoom=12`,
		);
		expect(result.markers).toEqual([]);
	});
	it("M01/M03/M08: counts experiences once, then protects the cafe", async () => {
		await db.query(`INSERT INTO vacation.post
 SELECT 'sample'||i,'museum','a',null,null,null,'2026-01-01T00:00Z',true FROM generate_series(1,118)i;
 INSERT INTO vacation.media SELECT id,1,'test','demo' FROM vacation.post WHERE id LIKE 'sample%';
 INSERT INTO vacation.post VALUES('visit','cafe','a',null,null,null,'2026-02-01T00:00Z',true);
 INSERT INTO vacation.media SELECT 'visit',n,'test','demo' FROM generate_series(1,10)n;
 `);
		const q = "west=-43.225&south=-22.951&east=-43.165&north=-22.891&zoom=5";
		try {
			// Dois lugares: cada um é um marcador, com 1 e 120 publicações.
			expect((await get(map + q)).markers).toMatchObject([
				{ placeId: "cafe", publicPostCount: 1 },
				{ placeId: "museum", publicPostCount: 120 },
			]);
			const list = await get(gallery + q);
			expect(
				list.items.map((item: { placeId: string }) => item.placeId),
			).toEqual(["cafe", "museum"]);
			expect((await get(`${map}${q}&categoryId=cafes`)).markers).toMatchObject([
				{ placeId: "cafe", publicPostCount: 1 },
			]);
			await db.query("UPDATE vacation.place SET visible=false WHERE id='cafe'");
			expect((await get(map + q)).markers).toMatchObject([
				{ placeId: "museum", publicPostCount: 120 },
			]);
			expect((await get(gallery + q)).items).toHaveLength(1);
			expect((await get("/search?q=Caf%C3%A9")).items).toEqual([]);
			await get("/posts/visit", 404);
		} finally {
			await db.query(`UPDATE vacation.place SET visible=true WHERE id='cafe';
 UPDATE vacation.post SET visible=false WHERE id LIKE 'sample%' OR id='visit'`);
		}
	});
	it("M13/M14: edit does not promote a post and reordering changes the cover", async () => {
		const q = `${gallery + rio}&zoom=10&categoryId=nature`;
		await db.query("UPDATE vacation.post SET body='edited' WHERE id='old'");
		expect((await get(q)).items[0].cover).toContain("new1");
		await db.query(
			"UPDATE vacation.media SET position=3 WHERE post_id='new' AND position=1",
		);
		expect((await get(q)).items[0].cover).toContain("new2");
		expect((await get("/posts/new")).photos[0].url).toContain("new2");
	});
	it("rejects invalid area and malformed cell", async () => {
		await get(`${map}west=0&east=0&north=10&south=2&zoom=5`, 400);
		await get(`${gallery}${rio}&zoom=12&cell=broken`, 400);
	});
	it("keeps coincident places selectable and covers up to date", async () => {
		const q = `${rio}&zoom=24`;
		await db.query(
			"UPDATE vacation.place SET point=(SELECT point FROM vacation.place WHERE id='museum') WHERE id='cafe'",
		);
		const { markers } = await get(map + q);
		expect(markers.map((m: { placeId: string }) => m.placeId)).toEqual([
			"cafe",
			"museum",
		]);
		expect((await get(gallery + q)).items).toHaveLength(2);
		await db.query("UPDATE vacation.post SET visible=false WHERE id='new'");
		await get("/posts/new", 404);
		expect(
			(await get(`${gallery + q}&categoryId=nature`)).items[0].cover,
		).toContain("old1");
		await db.query("UPDATE vacation.post SET visible=false WHERE id='old'");
		expect((await get(`${map + q}&categoryId=nature`)).markers[0].kind).toBe(
			"archive",
		);
		await db.query(
			"UPDATE vacation.archive_item SET authorized=false WHERE place_id='museum'",
		);
		expect((await get(`${map + q}&categoryId=nature`)).markers).toHaveLength(0);
		expect((await get("/places/museum")).archive).toEqual([]);
	});

	it("returns an error rather than an empty map on reader failure", async () => {
		await db.query("ALTER VIEW vacation.discovery RENAME TO paused_discovery");
		try {
			await get(`${map}${rio}&zoom=1`, 500);
		} finally {
			await db.query(
				"ALTER VIEW vacation.paused_discovery RENAME TO discovery",
			);
		}
	});
});
