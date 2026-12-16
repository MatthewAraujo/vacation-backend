// Etapa 8 · Conteúdo inicial. Critérios: toda foto mostra autor, licença e fonte;
// as fotos chegam ao banco em até 1280 px e sem metadados; repetir a importação não
// duplica; o lugar com acervo entra no mapa; o resumo da Wikipédia vem com crédito.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import { Client } from "pg";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { importArchive, type Manifest } from "../../db/commons.cjs";
import { importPlaces, type OverpassElement, parse } from "../../db/osm.cjs";
import { startApplication } from "../../src/application";

const socket = process.env.VACATION_SOCKET;
// Área isolada, longe da semente e dos outros testes.
const area = "west=59&east=61&south=59&north=61&zoom=18";
const spec = JSON.parse(
	readFileSync("../docs/contratos/mapa.openapi.json", "utf8"),
);
const placeSchema =
	spec.paths["/places/{id}"].get.responses["200"].content["application/json"]
		.schema;

const overpass = (
	wikidata2: string | undefined,
): { elements: OverpassElement[] } => ({
	elements: [
		{ type: "area", id: 3600099, tags: { name: "Acervolândia" } },
		{
			type: "node",
			id: 990001,
			lat: 60,
			lon: 60,
			tags: { name: "Museu Acervo", tourism: "museum", wikidata: "Q990001" },
		},
		{
			type: "node",
			id: 990002,
			lat: 60.1,
			lon: 60.1,
			tags: {
				name: "Mirante Acervo",
				tourism: "viewpoint",
				...(wikidata2 ? { wikidata: wikidata2 } : {}),
			},
		},
		{
			type: "node",
			id: 990003,
			lat: 60.2,
			lon: 60.2,
			tags: { name: "Praia Acervo", natural: "beach", wikidata: "não-é-id" },
		},
	],
});
const photo = (file: string, title: string) => ({
	title,
	file,
	origin: `https://commons.wikimedia.org/wiki/${encodeURIComponent(title)}`,
	credit: "Fulana de Tal",
	license: "CC BY-SA 4.0",
});

describe.skipIf(!socket)("Etapa 8 · Conteúdo inicial", () => {
	const db = new Client({
		host: socket,
		database: "vacation_test",
		user: "postgres",
	});
	let app: Awaited<ReturnType<typeof startApplication>>;
	let base = "";
	const dir = mkdtempSync(join(tmpdir(), "acervo-"));
	const validate = new Ajv2020({ strict: false }).compile(placeSchema);

	async function tx<T>(run: () => Promise<T>) {
		await db.query("BEGIN");
		try {
			const result = await run();
			await db.query("COMMIT");
			return result;
		} catch (e) {
			await db.query("ROLLBACK");
			throw e;
		}
	}
	const load = (wikidata2?: string) =>
		tx(() => importPlaces(db, parse(overpass(wikidata2)), { force: true }));
	const archive = (manifest: Manifest) =>
		tx(() => importArchive(db, manifest, dir, sharp));
	async function cleanup() {
		await db.query(`DELETE FROM vacation.archive_photo WHERE item_id IN
  (SELECT id FROM vacation.archive_item WHERE place_id LIKE 'osm-node-99000%');
 DELETE FROM vacation.archive_item WHERE place_id LIKE 'osm-node-99000%';
 DELETE FROM vacation.place_category WHERE place_id LIKE 'osm-node-99000%';
 DELETE FROM vacation.place WHERE id LIKE 'osm-node-99000%';`);
	}
	async function get<T>(path: string) {
		const res = await fetch(base + path);
		expect(res.status, path).toBe(200);
		return (await res.json()) as T;
	}
	const manifest = (photos: ReturnType<typeof photo>[]): Manifest => ({
		places: [
			{
				osmId: "node/990001",
				photos,
				wiki: {
					title: "Museu Acervo",
					extract: "O Museu Acervo é um museu de teste.",
					url: "https://pt.wikipedia.org/wiki/Museu_Acervo",
				},
			},
			{ osmId: "node/990002", photos: [], wiki: null },
			{ osmId: "node/999999", photos: [], wiki: null },
		],
	});

	beforeAll(async () => {
		if (!socket?.match(/^\/tmp\/vacation-\w+\/socket$/))
			throw Error("Use disposable database");
		await db.connect();
		await cleanup();
		// Foto grande com EXIF e GPS, e uma pequena: a importação reduz e limpa.
		const big = await sharp({
			create: { width: 3000, height: 2000, channels: 3, background: "#4a7" },
		})
			.jpeg()
			.withExif({
				IFD0: { Artist: "Câmera" },
				IFD3: { GPSLatitudeRef: "S", GPSLatitude: "22/1 54/1 0/1" },
			})
			.toBuffer();
		writeFileSync(join(dir, "a.jpg"), big);
		writeFileSync(
			join(dir, "b.jpg"),
			await sharp({
				create: { width: 800, height: 600, channels: 3, background: "#a74" },
			})
				.jpeg()
				.toBuffer(),
		);
		await load("Q990002");
		app = await startApplication(0);
		base = await app.getUrl();
	});
	afterAll(async () => {
		await cleanup();
		await db.end();
		await app?.close();
		rmSync(dir, { recursive: true, force: true });
	});

	it("a importação do OSM guarda a ligação com o Wikidata", async () => {
		const wikidata = async () =>
			Object.fromEntries(
				(
					await db.query(
						"SELECT id,wikidata FROM vacation.place WHERE id LIKE 'osm-node-99000%' ORDER BY id",
					)
				).rows.map((r) => [r.id, r.wikidata]),
			);
		expect(await wikidata()).toEqual({
			"osm-node-990001": "Q990001",
			"osm-node-990002": "Q990002",
			"osm-node-990003": null,
		});
		// A etiqueta saiu do OSM: a ligação sai também.
		const { updated } = await load();
		expect(updated).toBeGreaterThanOrEqual(1);
		expect((await wikidata())["osm-node-990002"]).toBeNull();
		await load("Q990002");
	});

	it("grava as fotos reduzidas, sem metadados, e põe o lugar no mapa", async () => {
		const result = await archive(
			manifest([photo("a.jpg", "File:A.jpg"), photo("b.jpg", "File:B.jpg")]),
		);
		expect(result).toEqual({ photos: 2, wikis: 1, missing: 1, removed: 0 });

		const place = await get<{
			wikipedia: { title: string; url: string; license: string } | null;
			archive: {
				url: string;
				credit: string;
				license: string;
				origin: string;
			}[];
		}>("/places/osm-node-990001");
		expect(validate(place), JSON.stringify(validate.errors)).toBe(true);
		expect(place.wikipedia).toMatchObject({
			title: "Museu Acervo",
			url: "https://pt.wikipedia.org/wiki/Museu_Acervo",
			license: "CC BY-SA 4.0",
		});
		expect(place.archive).toHaveLength(2);
		for (const a of place.archive)
			expect(a).toMatchObject({
				credit: "Fulana de Tal",
				license: "CC BY-SA 4.0",
				origin: expect.stringMatching(/^https:\/\/commons\.wikimedia\.org\//),
			});

		const sizes = [];
		for (const a of place.archive) {
			const res = await fetch(base + a.url.replace(/^\/api/, ""));
			expect(res.status).toBe(200);
			const meta = await sharp(Buffer.from(await res.arrayBuffer())).metadata();
			expect(meta.exif, a.url).toBeUndefined();
			sizes.push([meta.width, meta.height]);
		}
		expect(sizes.sort()).toEqual([
			[1280, 853],
			[800, 600],
		]);

		const { markers } = await get<{
			markers: { placeId: string; kind: string }[];
		}>(`/exploration/map?${area}`);
		expect(markers.map((m) => [m.placeId, m.kind])).toEqual([
			["osm-node-990001", "archive"],
		]);
		// Lugar sem acervo nem resumo continua sem o campo.
		expect(
			(await get<{ wikipedia: unknown }>("/places/osm-node-990002")).wikipedia,
		).toBeNull();
	});

	it("repetir não duplica e tira as fotos que saíram do acervo", async () => {
		await archive(
			manifest([photo("a.jpg", "File:A.jpg"), photo("b.jpg", "File:B.jpg")]),
		);
		const result = await archive(manifest([photo("b.jpg", "File:B.jpg")]));
		expect(result).toEqual({ photos: 1, wikis: 1, missing: 1, removed: 1 });
		const { rows } = await db.query(
			"SELECT count(*)::int n FROM vacation.archive_item WHERE place_id='osm-node-990001'",
		);
		expect(rows[0].n).toBe(1);
	});
});
