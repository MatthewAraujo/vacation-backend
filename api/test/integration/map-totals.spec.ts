// Etapa 3, critério 1 (Especificação 0.2): a soma dos grupos é igual ao total da região.
// Os totais esperados vêm dos dados gerados aqui, sem consultar o banco.
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApplication } from "../../src/application";

const socket = process.env.VACATION_SOCKET;

type Synthetic = {
	id: string;
	lon: number;
	lat: number;
	visible: boolean;
	nature: boolean;
	posts: { id: string; visible: boolean }[];
	archive: boolean;
};

// Gerador reproduzível: a mesma semente produz sempre os mesmos lugares.
function random(seed: number) {
	let state = seed;
	return () => {
		state = (state * 1103515245 + 12345) % 2147483648;
		return state / 2147483648;
	};
}

// Duas áreas sem dados da semente: sul do Atlântico e Pacífico Norte, cruzando 180°.
const areas = [
	{ west: 20, east: 40, south: -40, north: -30 },
	{ west: 175, east: -175, south: 40, north: 50 },
];

function generate(): Synthetic[] {
	const next = random(20261216);
	const places: Synthetic[] = [];
	for (let i = 0; i < 600; i++) {
		const area = areas[i % 2];
		const width =
			area.east > area.west
				? area.east - area.west
				: 360 + area.east - area.west;
		let lon = area.west + 0.000013 + next() * (width - 0.00003);
		if (lon >= 180) lon -= 360;
		const lat =
			area.south + 0.000017 + next() * (area.north - area.south - 0.00003);
		const id = `tot${i}`;
		const community = next() < 0.6;
		const posts = community
			? Array.from({ length: 1 + Math.floor(next() * 5) }, (_, n) => ({
					id: `${id}p${n}`,
					visible: next() < 0.85,
				}))
			: [];
		places.push({
			id,
			lon: Number(lon.toFixed(6)),
			lat: Number(lat.toFixed(6)),
			visible: next() < 0.9,
			nature: next() < 0.4,
			posts,
			archive: !community || next() < 0.3,
		});
	}
	return places;
}

function inside(
	p: { lon: number; lat: number },
	w: { west: number; east: number; south: number; north: number },
) {
	const lon =
		w.west <= w.east
			? p.lon >= w.west && p.lon <= w.east
			: p.lon >= w.west || p.lon <= w.east;
	return lon && p.lat >= w.south && p.lat <= w.north;
}

// O que a região deve mostrar, segundo as regras de visibilidade da leitura pública.
function expected(
	places: Synthetic[],
	w: { west: number; east: number; south: number; north: number },
	category?: string,
) {
	let posts = 0;
	let archivePlaces = 0;
	let placesTotal = 0;
	for (const p of places) {
		if (!p.visible || !inside(p, w)) continue;
		if (category === "nature" && !p.nature) continue;
		const publicPosts = p.posts.filter((post) => post.visible).length;
		if (publicPosts) {
			posts += publicPosts;
			placesTotal++;
		} else if (p.archive) {
			archivePlaces++;
			placesTotal++;
		}
	}
	return { posts, archivePlaces, places: placesTotal };
}

type Marker = {
	kind: "community" | "archive" | "cluster";
	publicPostCount?: number;
	archivePlaceCount?: number;
};

describe.skipIf(!socket)("Etapa 3 · soma dos grupos", () => {
	const places = generate();
	const db = new Client({
		host: socket,
		database: "vacation_test",
		user: "postgres",
	});
	let app: Awaited<ReturnType<typeof startApplication>>;
	let base: string;

	async function cleanup() {
		await db.query(`DELETE FROM vacation.media WHERE post_id LIKE 'tot%';
 DELETE FROM vacation.post WHERE id LIKE 'tot%';
 DELETE FROM vacation.archive_item WHERE place_id LIKE 'tot%';
 DELETE FROM vacation.place_category WHERE place_id LIKE 'tot%';
 DELETE FROM vacation.place WHERE id LIKE 'tot%';`);
	}

	beforeAll(async () => {
		if (!socket?.match(/^\/tmp\/vacation-\w+\/socket$/))
			throw Error("Use disposable database");
		await db.connect();
		await cleanup();
		const posts = places.flatMap((p) =>
			p.posts.map((post) => ({ ...post, place: p.id })),
		);
		await db.query(
			`INSERT INTO vacation.place
 SELECT id,'Total '||id,'Teste',ST_Point(lon,lat,4326),visible
 FROM json_to_recordset($1::json) AS t(id text,lon float8,lat float8,visible boolean)`,
			[JSON.stringify(places)],
		);
		await db.query(
			`INSERT INTO vacation.place_category
 SELECT id,'nature' FROM json_to_recordset($1::json) AS t(id text,nature boolean) WHERE nature`,
			[JSON.stringify(places)],
		);
		await db.query(
			`INSERT INTO vacation.post
 SELECT id,place,'a',null,null,null,'2026-12-01T12:00Z',visible
 FROM json_to_recordset($1::json) AS t(id text,place text,visible boolean);
`,
			[JSON.stringify(posts)],
		);
		await db.query(
			`INSERT INTO vacation.media
 SELECT id,1,'https://example.invalid/'||id||'.jpg','Foto de teste'
 FROM json_to_recordset($1::json) AS t(id text)`,
			[JSON.stringify(posts)],
		);
		await db.query(
			`INSERT INTO vacation.archive_item
 SELECT id||'a',id,'Acervo sintético',id||'a','Teste','https://example.invalid/source',
 'Apenas teste','https://example.invalid/'||id||'a.jpg','Exemplo',true
 FROM json_to_recordset($1::json) AS t(id text,archive boolean) WHERE archive`,
			[JSON.stringify(places)],
		);
		app = await startApplication(0);
		base = await app.getUrl();
	});

	afterAll(async () => {
		await app?.close();
		await cleanup();
		await db.end();
	});

	async function markers(
		w: { west: number; east: number; south: number; north: number },
		zoom: number,
		category?: string,
	): Promise<Marker[]> {
		const query = new URLSearchParams({
			west: String(w.west),
			east: String(w.east),
			south: String(w.south),
			north: String(w.north),
			zoom: String(zoom),
			...(category ? { categoryId: category } : {}),
		});
		const response = await fetch(`${base}/exploration/map?${query}`);
		expect(response.status).toBe(200);
		return (await response.json()).markers;
	}

	async function galleryCount(
		w: { west: number; east: number; south: number; north: number },
		zoom: number,
		category?: string,
	) {
		let total = 0;
		let offset: number | null = 0;
		while (offset !== null) {
			const query = new URLSearchParams({
				west: String(w.west),
				east: String(w.east),
				south: String(w.south),
				north: String(w.north),
				zoom: String(zoom),
				limit: "100",
				offset: String(offset),
				...(category ? { categoryId: category } : {}),
			});
			const response: Response = await fetch(
				`${base}/exploration/gallery?${query}`,
			);
			expect(response.status).toBe(200);
			const body: { items: unknown[]; nextOffset: number | null } =
				await response.json();
			total += body.items.length;
			offset = body.nextOffset;
		}
		return total;
	}

	const windows = [
		...areas,
		{ west: 22.5, east: 31.25, south: -37.5, north: -32.5 },
		{ west: 178, east: -179, south: 42, north: 47 },
		{ west: 179.5, east: 180, south: 40, north: 50 },
	];
	const zooms = [0, 2, 4, 6, 8, 10, 14, 18];

	it("soma de publicações e lugares de acervo é igual ao total em toda janela, zoom e filtro", async () => {
		let checked = 0;
		for (const w of windows) {
			for (const category of [undefined, "nature"]) {
				const want = expected(places, w, category);
				expect(want.places).toBeGreaterThan(0);
				for (const zoom of zooms) {
					const result = await markers(w, zoom, category);
					const posts = result.reduce(
						(n, m) => n + (m.publicPostCount ?? 0),
						0,
					);
					const archive = result.reduce(
						(n, m) =>
							n +
							(m.kind === "cluster"
								? (m.archivePlaceCount ?? 0)
								: Number(m.kind === "archive")),
						0,
					);
					const label = JSON.stringify({ w, zoom, category });
					expect(posts, label).toBe(want.posts);
					expect(archive, label).toBe(want.archivePlaces);
					checked++;
				}
			}
		}
		expect(checked).toBe(windows.length * 2 * zooms.length);
	});

	it("o total de lugares da lista confere com o da região", async () => {
		for (const w of windows) {
			for (const category of [undefined, "nature"]) {
				expect(await galleryCount(w, 6, category)).toBe(
					expected(places, w, category).places,
				);
			}
		}
	});

	it("aproximar o mapa divide os grupos sem mudar o total", async () => {
		const w = areas[0];
		const counts = [];
		for (const zoom of zooms) {
			const result = await markers(w, zoom);
			counts.push(result.length);
		}
		expect(counts[0]).toBeLessThan(counts[counts.length - 1]);
		for (let i = 1; i < counts.length; i++)
			expect(counts[i]).toBeGreaterThanOrEqual(counts[i - 1]);
	});
});
