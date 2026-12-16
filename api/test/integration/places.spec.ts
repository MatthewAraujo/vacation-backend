// Etapa 4 · Lugares. Um teste por critério da Especificação 0.2:
// repetir a importação não cria lugar em dobro; a base aberta pode ser baixada;
// nome parecido a até 50 m gera aviso; lugar pendente só aparece para o autor e os
// moderadores; usuário comum não altera lugar aprovado.
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";
import { Client } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { importPlaces, parse } from "../../db/osm.cjs";
import { startApplication } from "../../src/application";
import overpass from "../fixtures/overpass";

const socket = process.env.VACATION_SOCKET;
const origin = "http://127.0.0.1:5261";
// Colombo, no Centro do Rio (node/1 da amostra).
const colombo = { lat: -22.9056, lon: -43.1766 };

describe.skipIf(!socket)("Etapa 4 · Lugares", () => {
	const db = new Client({
		host: socket,
		database: "vacation_test",
		user: "postgres",
	});
	let app: Awaited<ReturnType<typeof startApplication>>;
	let base = "";
	let token = "";
	let author = "";
	let other = "";
	let moderator = "";

	async function load(data = overpass(), force = false) {
		await db.query("BEGIN");
		try {
			const result = await importPlaces(db, parse(data), { force });
			await db.query("COMMIT");
			return result;
		} catch (e) {
			await db.query("ROLLBACK");
			throw e;
		}
	}
	async function cleanup() {
		await db.query(`DELETE FROM vacation.review WHERE reason LIKE 'etapa4%';
 DELETE FROM vacation.media WHERE post_id='etapa4post';
 DELETE FROM vacation.post WHERE place_id LIKE 'osm-%' OR place_id IN (SELECT id FROM vacation.place WHERE name LIKE 'Etapa4%');
 DELETE FROM vacation.place_category WHERE place_id LIKE 'osm-%' OR place_id IN (SELECT id FROM vacation.place WHERE name LIKE 'Etapa4%');
 DELETE FROM vacation.place WHERE origin='osm' OR name LIKE 'Etapa4%';`);
	}
	async function send(cookie: string, path: string, body?: object) {
		return fetch(base + path, {
			method: body ? "POST" : "GET",
			headers: { cookie, origin, "content-type": "application/json" },
			body: body ? JSON.stringify(body) : undefined,
		});
	}
	async function register(name: string) {
		const password = randomUUID();
		const email = `${name}@example.invalid`;
		await send("", "/auth/sign-up/email", {
			email,
			username: name,
			birthDate: "1990-01-01",
			terms: "2026-12-16-rascunho",
			password,
		});
		expect((await send("", "/auth/confirm-email", { token })).ok).toBe(true);
		const login = await send("", "/auth/sign-in/email", { email, password });
		const cookie = login.headers.getSetCookie()[0].split(";")[0];
		await send(cookie, "/auth/profile", { username: name, displayName: name });
		return cookie;
	}
	const suggest = (cookie: string, body: object) =>
		send(cookie, "/community/review", {
			kind: "proposal",
			reason: "etapa4",
			context: "Centro, Rio de Janeiro",
			category: "history",
			...body,
		});
	const mine = async (cookie: string) =>
		(await send(cookie, "/community/mine")).json();
	// Deslocamento para o norte em metros.
	const north = (m: number) => colombo.lat + m / 111_320;

	beforeAll(async () => {
		await db.connect();
		await cleanup();
		app = await startApplication(0, async (_to, _flow, value) => {
			token = value;
		});
		base = await app.getUrl();
		author = await register("etapa4autor");
		other = await register("etapa4outro");
		moderator = await register("etapa4mod");
		await db.query(
			"INSERT INTO vacation.moderator SELECT id FROM vacation.profile_public WHERE username='etapa4mod'",
		);
	}, 30000);

	// Cada teste parte só com as contas; a ordem é embaralhada.
	beforeEach(cleanup);

	afterAll(async () => {
		await cleanup();
		await db.query(
			"DELETE FROM vacation_auth.\"user\" WHERE email LIKE 'etapa4%@example.invalid'",
		);
		await app?.close();
		await db.end();
	});

	it("repetir a importação não cria lugar em dobro", async () => {
		expect(await load()).toEqual({
			received: 5,
			inserted: 5,
			updated: 0,
			removed: 0,
		});
		expect(await load()).toEqual({
			received: 5,
			inserted: 0,
			updated: 0,
			removed: 0,
		});
		const count = async () =>
			Number(
				(
					await db.query(
						"SELECT count(*) n FROM vacation.place WHERE origin='osm'",
					)
				).rows[0].n,
			);
		expect(await count()).toBe(5);

		// Mudança no OSM atualiza, salvo quando um moderador já corrigiu o lugar.
		await db.query(
			"UPDATE vacation.place SET name='Cristo (corrigido)',corrected_at=now() WHERE osm_id='node/3'",
		);
		const renamed = overpass();
		for (const e of renamed.elements)
			if (e.tags?.name === "Praia de Copacabana" || e.id === 3)
				e.tags = { ...e.tags, name: `${e.tags?.name} novo` };
		expect(await load(renamed)).toMatchObject({ inserted: 0, updated: 1 });
		const names = (
			await db.query(
				"SELECT osm_id,name FROM vacation.place WHERE osm_id IN ('way/2','node/3') ORDER BY osm_id",
			)
		).rows;
		expect(names).toEqual([
			{ osm_id: "node/3", name: "Cristo (corrigido)" },
			{ osm_id: "way/2", name: "Praia de Copacabana novo" },
		]);

		// Sumiu do OSM: sai do ar se não tiver publicação; volta se reaparecer.
		await db.query(
			`INSERT INTO vacation.post(id,place_id,author_id,title,body,experience_date,published_at,visible)
 SELECT 'etapa4post','osm-relation-7',id,'Trilha','etapa4','2025-01-01',now(),true FROM vacation.profile_public WHERE username='etapa4autor'`,
		);
		const without = overpass({ without: ["node/6", "relation/7"] });
		expect(await load(without, true)).toMatchObject({ removed: 1 });
		const visible = async (id: string) =>
			(
				await db.query("SELECT visible FROM vacation.place WHERE osm_id=$1", [
					id,
				])
			).rows[0].visible;
		expect(await visible("node/6")).toBe(false);
		expect(await visible("relation/7")).toBe(true);
		expect(await load()).toMatchObject({ inserted: 0, updated: 1 });
		expect(await visible("node/6")).toBe(true);
		expect(await count()).toBe(5);

		// Um download incompleto não tira a base do ar.
		await expect(
			load(overpass({ without: ["way/2", "node/3"] })),
		).rejects.toThrow(/--force/);
		expect(await visible("way/2")).toBe(true);
	});

	it("lugar importado entra na busca e na publicação, e no mapa só com publicação", async () => {
		await load();
		await db.query(
			`INSERT INTO vacation.post(id,place_id,author_id,title,body,experience_date,published_at,visible)
 SELECT 'etapa4post','osm-relation-7',id,'Trilha','etapa4','2025-01-01',now(),true FROM vacation.profile_public WHERE username='etapa4autor';
 INSERT INTO vacation.media VALUES ('etapa4post',1,'etapa4','Trilha')`,
		);
		const search = await (
			await fetch(`${base}/search?q=Confeitaria%20Colombo`)
		).json();
		expect(search.items.map((i: { id: string }) => i.id)).toContain(
			"osm-node-1",
		);
		const page = await (await fetch(`${base}/places/osm-node-1`)).json();
		expect(page).toMatchObject({ origin: "osm", categories: ["history"] });
		const map = await (
			await fetch(
				`${base}/exploration/map?west=-43.3&east=-43&south=-23&north=-22.8&zoom=16`,
			)
		).json();
		const ids = map.markers.map((m: { placeId?: string }) => m.placeId);
		expect(ids).not.toContain("osm-node-1");
		expect(ids).toContain("osm-relation-7");
	});

	it("a base aberta pode ser baixada", async () => {
		await load();
		await db.query(
			"UPDATE vacation.place SET visible=false WHERE osm_id='node/6'",
		);
		const response = await fetch(`${base}/data/places.geojson`);
		expect(response.headers.get("content-type")).toContain(
			"application/geo+json",
		);
		expect(response.headers.get("content-disposition")).toContain(
			"lugares.geojson",
		);
		const data = await response.json();
		const contract = JSON.parse(
			readFileSync("../docs/contratos/mapa.openapi.json", "utf8"),
		).paths["/data/places.geojson"].get.responses["200"].content[
			"application/geo+json"
		].schema;
		const validate = new Ajv2020({ strict: false }).compile(contract);
		expect(validate(data), JSON.stringify(validate.errors)).toBe(true);
		expect(data).toMatchObject({
			type: "FeatureCollection",
			license: "ODbL-1.0",
		});
		expect(data.attribution).toContain("OpenStreetMap");
		const colomboFeature = data.features.find(
			(f: { id: string }) => f.id === "osm-node-1",
		);
		expect(colomboFeature).toEqual({
			type: "Feature",
			id: "osm-node-1",
			geometry: { type: "Point", coordinates: [colombo.lon, colombo.lat] },
			properties: {
				name: "Confeitaria Colombo",
				context: "Centro, Rio de Janeiro",
				categories: ["history"],
				origin: "osm",
				osmId: "node/1",
			},
		});
		const ids = data.features.map((f: { id: string }) => f.id);
		expect(ids).not.toContain("osm-node-6");
		// Só a tabela de lugares: nenhuma conta, publicação ou foto.
		const text = JSON.stringify(data);
		expect(text).not.toMatch(/etapa4autor|etapa4post|username|author|photo/);
		await db.query(
			"UPDATE vacation.place SET visible=true WHERE osm_id='node/6'",
		);
	});

	it("nome parecido a até 50 m gera aviso", async () => {
		await load();
		const warn = async (name: string, meters: number) => {
			const r = await suggest(author, {
				name,
				lat: north(meters),
				lon: colombo.lon,
			});
			const body = await r.json();
			if (r.status === 201) {
				await db.query("DELETE FROM vacation.review WHERE id=$1", [body.id]);
				return [];
			}
			expect(r.status).toBe(409);
			return body.duplicates.map((d: { id: string }) => d.id);
		};
		// Acento, maiúscula e palavra a mais ainda contam como parecido.
		expect(await warn("Confeitaria Colombo", 30)).toEqual(["osm-node-1"]);
		expect(await warn("confeitaria colômbo", 30)).toEqual(["osm-node-1"]);
		expect(await warn("Confeitaria Colombo Centro", 45)).toEqual([
			"osm-node-1",
		]);
		// Nome diferente ao lado, ou mesmo nome longe, não avisam.
		expect(await warn("Etapa4 Livraria Leonardo", 10)).toEqual([]);
		expect(await warn("Confeitaria Colombo", 80)).toEqual([]);

		// Com confirmação, a sugestão segue para o moderador com os possíveis duplicados.
		const confirmed = await suggest(author, {
			name: "Etapa4 Confeitaria Colombo",
			lat: north(20),
			lon: colombo.lon,
			confirm: true,
		});
		expect(confirmed.status).toBe(201);
		const { id } = await confirmed.json();
		const queued = (await mine(moderator)).reviews.find(
			(r: { id: string }) => r.id === id,
		);
		expect(queued.payload.duplicates).toEqual([
			{
				id: "osm-node-1",
				name: "Confeitaria Colombo",
				context: "Centro, Rio de Janeiro",
				pending: false,
			},
		]);
		// Outra sugestão parecida ali perto avisa também sobre a pendente.
		const again = await suggest(other, {
			name: "Etapa4 Confeitaria Colombo",
			lat: north(25),
			lon: colombo.lon,
		});
		expect(again.status).toBe(409);
		expect((await again.json()).duplicates).toContainEqual(
			expect.objectContaining({ id, pending: true }),
		);
		// O moderador decide: aprovar não é bloqueado pelo aviso.
		expect(
			(await send(moderator, "/community/moderate", { id, action: "approve" }))
				.status,
		).toBe(201);
		const place = (
			await db.query("SELECT origin FROM vacation.place WHERE id=$1", [
				queued.target,
			])
		).rows[0];
		expect(place).toEqual({ origin: "community" });
	});

	it("lugar pendente só aparece para o autor e os moderadores", async () => {
		const name = "Etapa4 Mirante Pendente";
		const r = await suggest(author, {
			name,
			lat: -22.95,
			lon: -43.25,
			category: "sights",
		});
		expect(r.status).toBe(201);
		const { id } = await r.json();
		const target = (
			await db.query("SELECT target FROM vacation.review WHERE id=$1", [id])
		).rows[0].target;

		const ofAuthor = await mine(author);
		expect(ofAuthor.suggestions).toContainEqual(
			expect.objectContaining({ id, name, outcome: null }),
		);
		expect(ofAuthor.reviews).toEqual([]);
		const ofModerator = await mine(moderator);
		expect(ofModerator.reviews.map((x: { id: string }) => x.id)).toContain(id);

		const ofOther = await mine(other);
		expect(JSON.stringify(ofOther)).not.toContain(name);
		const visitor = [
			await (
				await fetch(`${base}/search?q=${encodeURIComponent(name)}`)
			).text(),
			await (await fetch(`${base}/data/places.geojson`)).text(),
			await (
				await fetch(
					`${base}/exploration/map?west=-43.3&east=-43.2&south=-23&north=-22.9&zoom=16`,
				)
			).text(),
		];
		for (const body of visitor) expect(body).not.toContain(name);
		expect((await fetch(`${base}/places/${target}`)).status).toBe(404);
	});

	it("usuário comum não altera lugar aprovado", async () => {
		await load();
		const before = (
			await db.query(
				"SELECT name,context,ST_AsText(point) point FROM vacation.place WHERE id='osm-way-2'",
			)
		).rows[0];
		const correction = {
			kind: "correction",
			target: "osm-way-2",
			reason: "etapa4",
			name: "Etapa4 Praia Renomeada",
			context: "Copacabana, Rio de Janeiro",
			category: "beach",
			lat: -22.97,
			lon: -43.18,
		};
		const sent = await send(other, "/community/review", correction);
		expect(sent.status).toBe(201);
		const { id } = await sent.json();
		const now = async () =>
			(
				await db.query(
					"SELECT name,context,ST_AsText(point) point,corrected_at FROM vacation.place WHERE id='osm-way-2'",
				)
			).rows[0];
		// A correção espera na fila; o lugar não muda.
		expect(await now()).toMatchObject(before);
		// Só moderador decide.
		expect(
			(await send(other, "/community/moderate", { id, action: "approve" }))
				.status,
		).toBe(403);
		expect(
			(await send(author, "/community/moderate", { id, action: "approve" }))
				.status,
		).toBe(403);
		expect(await now()).toMatchObject(before);
		// Não há rota para alterar um lugar diretamente.
		for (const method of ["PUT", "PATCH", "POST", "DELETE"])
			expect(
				(
					await fetch(`${base}/places/osm-way-2`, {
						method,
						headers: {
							cookie: other,
							origin,
							"content-type": "application/json",
						},
						body: method === "DELETE" ? undefined : JSON.stringify(correction),
					})
				).status,
			).toBe(404);
		// Aprovada pelo moderador, a correção vale e a reimportação não a desfaz.
		expect(
			(await send(moderator, "/community/moderate", { id, action: "approve" }))
				.status,
		).toBe(201);
		const corrected = await now();
		expect(corrected.name).toBe("Etapa4 Praia Renomeada");
		expect(corrected.corrected_at).not.toBeNull();
		await load();
		expect((await now()).name).toBe("Etapa4 Praia Renomeada");
	});
});
