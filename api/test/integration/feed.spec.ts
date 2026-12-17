// Etapa 6 · Páginas públicas. Um teste por critério da Especificação 0.2:
// lugar e publicação abrem por link sem login; o filtro muda mapa e lista juntos;
// "Mais salvos" ordena pela contagem de salvamentos. Salvos no mapa: navegador.
// Decisões de Matthew em 16/12/2026: a lista mostra publicações e acervo; filtros por
// categoria, ano da experiência e até 3 registros; ordens Mais recentes e Mais salvos.
import { readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";
import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApplication } from "../../src/application";

const socket = process.env.VACATION_SOCKET;
// Área isolada, longe da semente e dos outros testes.
const area = "west=49&east=51&south=49&north=51&zoom=18";
const spec = JSON.parse(
	readFileSync("../docs/contratos/mapa.openapi.json", "utf8"),
);
const feedSchema =
	spec.paths["/exploration/feed"].get.responses["200"].content[
		"application/json"
	].schema;

type Feed = {
	total: number;
	places: number;
	items: { kind: string; id: string; placeId: string; saves: number }[];
	nextOffset: number | null;
};

describe.skipIf(!socket)("Etapa 6 · Páginas públicas", () => {
	const db = new Client({
		host: socket,
		database: "vacation_test",
		user: "postgres",
	});
	let app: Awaited<ReturnType<typeof startApplication>>;
	let base = "";
	const validate = new Ajv2020({ strict: false }).compile(feedSchema);

	async function get<T>(path: string) {
		const res = await fetch(base + path);
		expect(res.status, path).toBe(200);
		return (await res.json()) as T;
	}
	async function feed(params = "") {
		const body = await get<Feed>(`/exploration/feed?${area}${params}`);
		expect(validate(body), JSON.stringify(validate.errors)).toBe(true);
		return body;
	}
	async function mapPlaces(params = "") {
		const { markers } = await get<{
			markers: { placeId: string; publicPostCount?: number }[];
		}>(`/exploration/map?${area}${params}`);
		return Object.fromEntries(
			markers.map((m) => [m.placeId, m.publicPostCount ?? 0]),
		);
	}
	async function cleanup() {
		await db.query(`DELETE FROM vacation.bookmark WHERE target LIKE 'feed%';
 DELETE FROM vacation.media WHERE post_id LIKE 'feed%';
 DELETE FROM vacation.post WHERE id LIKE 'feed%';
 DELETE FROM vacation.archive_item WHERE id LIKE 'feed%';
 DELETE FROM vacation.place_category WHERE place_id LIKE 'feed%';
 DELETE FROM vacation.place WHERE id LIKE 'feed%';
 DELETE FROM vacation_auth."user" WHERE id LIKE 'feedu%';`);
	}

	beforeAll(async () => {
		if (!socket?.match(/^\/tmp\/vacation-\w+\/socket$/))
			throw Error("Use disposable database");
		await db.connect();
		await cleanup();
		// feedmuseu: cultura, 4 publicações (uma de 2024). feedparque: natureza, uma de 2024.
		// feedacervo: só acervo, duas fotos; feedacervo4: só acervo, quatro. feedpend: lugar pendente com publicação.
		await db.query(`INSERT INTO vacation.place(id,name,context,point,visible) VALUES
 ('feedmuseu','Museu Feed','Teste',ST_Point(50.0,50.0,4326),true),
 ('feedparque','Parque Feed','Teste',ST_Point(50.1,50.1,4326),true),
 ('feedacervo','Acervo Feed','Teste',ST_Point(50.2,50.2,4326),true),
 ('feedacervo4','Acervo Grande Feed','Teste',ST_Point(50.25,50.25,4326),true);
 INSERT INTO vacation.place(id,name,context,point,visible,status) VALUES
 ('feedpend','Pendente Feed','Teste',ST_Point(50.3,50.3,4326),false,'pending');
 INSERT INTO vacation.place_category VALUES ('feedmuseu','culture'),('feedparque','nature');
 INSERT INTO vacation.post VALUES
 ('feed1','feedmuseu','a','Primeira',null,'2024-05','2026-12-01T12:00Z',true),
 ('feed2','feedmuseu','b','Segunda',null,'2025','2026-12-02T12:00Z',true),
 ('feed3','feedmuseu','a','Terceira',null,null,'2026-12-03T12:00Z',true),
 ('feed4','feedmuseu','b','Quarta',null,'2026-01-10','2026-12-04T12:00Z',true),
 ('feed5','feedparque','a','Parque',null,'2024','2026-11-01T12:00Z',true),
 ('feed6','feedpend','a','Pendente',null,'2024','2026-12-05T12:00Z',true);
 INSERT INTO vacation.media SELECT id,1,'https://example.invalid/'||id||'.jpg','Foto' FROM vacation.post WHERE id LIKE 'feed%';
 INSERT INTO vacation.archive_item VALUES
 ('feedarq1','feedacervo','Acervo sintético','feedarq1','Teste','https://example.invalid/s','Apenas teste','https://example.invalid/feedarq1.jpg','Exemplo',true),
 ('feedarq2','feedacervo','Acervo sintético','feedarq2','Teste','https://example.invalid/s','Apenas teste','https://example.invalid/feedarq2.jpg','Exemplo',true);
 INSERT INTO vacation.archive_item SELECT 'feedarq'||n,'feedacervo4','Acervo sintético','feedarq'||n,'Teste','https://example.invalid/s','Apenas teste','https://example.invalid/feedarq'||n||'.jpg','Exemplo',true FROM generate_series(3,6) n;
 INSERT INTO vacation_auth."user"(id,name,email,"emailVerified",terms_version) VALUES
 ('feedu1','feed_u1','feedu1@example.invalid',true,'teste'),
 ('feedu2','feed_u2','feedu2@example.invalid',true,'teste'),
 ('feedu3','feed_u3','feedu3@example.invalid',true,'teste');`);
		app = await startApplication(0);
		base = await app.getUrl();
	});
	afterAll(async () => {
		await cleanup();
		await db.end();
		await app?.close();
	});

	it("lugar e publicação abrem por link sem login", async () => {
		const place = await get<{ name: string; posts: unknown[] }>(
			"/places/feedmuseu",
		);
		expect(place.name).toBe("Museu Feed");
		expect(place.posts).toHaveLength(4);
		const post = await get<{ title: string; photos: unknown[] }>(
			"/posts/feed1",
		);
		expect(post.title).toBe("Primeira");
		expect(post.photos).toHaveLength(1);
		// Lugar ainda pendente não abre para quem não é o autor.
		expect((await fetch(`${base}/places/feedpend`)).status).toBe(404);
		expect((await fetch(`${base}/posts/feed6`)).status).toBe(404);
	});

	it("o filtro muda mapa e lista juntos", async () => {
		const cases: [string, Record<string, number>, number][] = [
			["", { feedmuseu: 4, feedparque: 1, feedacervo: 0, feedacervo4: 0 }, 11],
			["&categoryId=nature", { feedparque: 1 }, 1],
			["&year=2024", { feedmuseu: 1, feedparque: 1 }, 2],
			["&few=true", { feedparque: 1, feedacervo: 0 }, 3],
			["&year=2024&few=true&categoryId=culture", { feedmuseu: 1 }, 1],
			["&year=1999", {}, 0],
		];
		for (const [filter, places, total] of cases) {
			expect(await mapPlaces(filter), filter).toEqual(places);
			const list = await feed(`${filter}&limit=100`);
			expect(list.total, filter).toBe(total);
			expect(list.places, filter).toBe(Object.keys(places).length);
			expect(new Set(list.items.map((i) => i.placeId)), filter).toEqual(
				new Set(Object.keys(places)),
			);
		}
		// O ano vale para cada publicação, não só para o lugar.
		const y = await feed("&year=2024");
		expect(y.items.map((i) => i.id).sort()).toEqual(["feed1", "feed5"]);
	});

	it("lista registros: publicações recentes primeiro, acervo depois, em páginas", async () => {
		const first = await feed("&limit=4");
		expect(first.items.map((i) => i.id)).toEqual([
			"feed4",
			"feed3",
			"feed2",
			"feed1",
		]);
		expect(first.nextOffset).toBe(4);
		const rest = await feed("&limit=4&offset=4");
		expect(rest.items.map((i) => [i.kind, i.id])).toEqual([
			["post", "feed5"],
			["archive", "feedarq1"],
			["archive", "feedarq2"],
			["archive", "feedarq3"],
		]);
		expect(rest.nextOffset).toBe(8);
		const last = await feed("&limit=4&offset=8");
		expect(last.items.map((i) => i.id)).toEqual([
			"feedarq4",
			"feedarq5",
			"feedarq6",
		]);
		expect(last.nextOffset).toBeNull();
	});

	it("Mais salvos ordena pela contagem de salvamentos", async () => {
		await db.query(`INSERT INTO vacation.bookmark(user_id,kind,target) VALUES
 ('feedu1','post','feed1'),('feedu2','post','feed1'),('feedu3','post','feed1'),
 ('feedu1','post','feed5'),('feedu2','post','feed5'),
 ('feedu3','post','feed3'),
 ('feedu1','place','feedmuseu'),('feedu2','place','feedmuseu')`);
		const saved = await feed("&sort=saved&limit=100");
		expect(saved.items.map((i) => [i.id, i.saves])).toEqual([
			["feed1", 3],
			["feed5", 2],
			["feed3", 1],
			["feed4", 0],
			["feed2", 0],
			["feedarq1", 0],
			["feedarq2", 0],
			["feedarq3", 0],
			["feedarq4", 0],
			["feedarq5", 0],
			["feedarq6", 0],
		]);
		const place = await get<{ posts: { id: string; saves: number }[] }>(
			"/places/feedmuseu?sort=saved",
		);
		expect(place.posts.map((p) => p.id)).toEqual([
			"feed1",
			"feed3",
			"feed4",
			"feed2",
		]);
		// Salvar o lugar não conta para as publicações dele.
		expect(place.posts.map((p) => p.saves)).toEqual([3, 1, 0, 0]);
		const recent = await get<{ posts: { id: string }[] }>("/places/feedmuseu");
		expect(recent.posts.map((p) => p.id)).toEqual([
			"feed4",
			"feed3",
			"feed2",
			"feed1",
		]);
	});

	it("recusa parâmetros inválidos", async () => {
		for (const bad of [
			"&year=24",
			"&year=abcd",
			"&few=yes",
			"&sort=popular",
			"&cell=x",
		])
			expect(
				(await fetch(`${base}/exploration/feed?${area}${bad}`)).status,
				bad,
			).toBe(400);
		expect((await fetch(`${base}/places/feedmuseu?sort=x`)).status).toBe(400);
		expect(
			(await fetch(`${base}/exploration/map?${area}&year=2024x`)).status,
		).toBe(400);
	});
});
