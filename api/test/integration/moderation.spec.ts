// Etapa 7 · Moderação. Critérios da Especificação 0.2: publicação removida e suas fotos
// param de abrir em até 1 minuto; o autor recebe a regra; toda decisão pode ser desfeita.
// Decisões de Matthew em 16/12/2026: seis regras da comunidade, aviso na Minha área,
// qualquer moderador desfaz a qualquer momento, o moderador marca área sensível, e unir
// lugares leva publicações, salvos, acervo e categorias.
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startApplication } from "../../src/application";

const socket = process.env.VACATION_SOCKET;
const origin = "http://127.0.0.1:5261";
// Área isolada, longe da semente e dos outros testes.
const area = "west=19&east=23&south=29&north=31&zoom=12";

describe.skipIf(!socket)("Etapa 7 · Moderação", () => {
	const db = new Client({
		host: socket,
		database: "vacation_test",
		user: "postgres",
	});
	let app: Awaited<ReturnType<typeof startApplication>>;
	let base = "";
	let token = "";
	let author = "";
	let reporter = "";
	let moderator = "";
	let other = "";
	let photo: Buffer;

	async function send(cookie: string, path: string, body?: object | FormData) {
		const form = body instanceof FormData;
		return fetch(base + path, {
			method: body ? "POST" : "GET",
			headers: {
				cookie,
				origin,
				...(form ? {} : { "content-type": "application/json" }),
			},
			body: form ? body : body ? JSON.stringify(body) : undefined,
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
	async function publish(cookie: string, place: string) {
		const f = new FormData();
		f.set("place", place);
		f.set("confirm", "true");
		f.set("title", "Moderação teste");
		f.set("order", JSON.stringify([{ alt: "teste" }]));
		f.append("photos", new Blob([new Uint8Array(photo)]), "photo.jpg");
		const r = await send(cookie, "/community/post", f);
		expect(r.status).toBe(201);
		return (await r.json()).id as string;
	}
	async function report(kind: string, target: string, extra = {}) {
		const r = await send(reporter, "/community/review", {
			kind,
			target,
			reason: "moderacao-teste",
			...extra,
		});
		expect(r.status, await r.clone().text()).toBe(201);
		return (
			await db.query(
				"SELECT id FROM vacation.review WHERE reason='moderacao-teste' AND target=$1 AND outcome IS NULL",
				[kind === "proposal" ? (await r.json()).place.id : target],
			)
		).rows[0].id as string;
	}
	async function moderate(body: object, cookie = moderator) {
		return (await send(cookie, "/community/moderate", body)).status;
	}
	async function lastAction(target: string) {
		return (
			await db.query(
				"SELECT id FROM vacation.moderation_action WHERE target=$1 ORDER BY created_at DESC LIMIT 1",
				[target],
			)
		).rows[0].id as string;
	}
	async function undo(id: string, cookie = moderator) {
		return send(cookie, "/community/undo", { id });
	}
	const mine = async (cookie: string) =>
		(await send(cookie, "/community/mine")).json();
	const status = async (path: string, cookie = "") =>
		(await fetch(base + path, { headers: { cookie } })).status;
	const queued = async (id: string) =>
		(await mine(moderator)).reviews.some((r: { id: string }) => r.id === id);
	async function place(id: string) {
		return (await fetch(`${base}/places/${id}`)).json();
	}

	async function cleanup() {
		await db.query(`DELETE FROM vacation.moderation_action WHERE target LIKE 'mod-%'
  OR target IN (SELECT id FROM vacation.post WHERE title='Moderação teste')
  OR target IN (SELECT id FROM vacation.place WHERE context='Moderação');
 DELETE FROM vacation.bookmark WHERE target LIKE 'mod-%';
 DELETE FROM vacation.media WHERE post_id IN (SELECT id FROM vacation.post WHERE title='Moderação teste');
 DELETE FROM vacation.post WHERE title='Moderação teste';
 DELETE FROM vacation.review WHERE reason='moderacao-teste';
 DELETE FROM vacation.archive_item WHERE id LIKE 'mod-%';
 DELETE FROM vacation.place_category WHERE place_id IN (SELECT id FROM vacation.place WHERE context='Moderação');
 UPDATE vacation.place SET merged_into=NULL,status='refused',visible=false WHERE context='Moderação';
 DELETE FROM vacation.place WHERE context='Moderação';
 INSERT INTO vacation.place(id,name,context,point,visible) VALUES
  ('mod-ok','Mirante Moderação','Moderação',ST_Point(20.0123,30.0456,4326),true),
  ('mod-dup','Mirante da Moderação','Moderação',ST_Point(20.0124,30.0458,4326),true);
 INSERT INTO vacation.place_category VALUES ('mod-ok','sights'),('mod-dup','nature');
 INSERT INTO vacation.archive_item VALUES ('mod-arq','mod-dup','Acervo sintético','mod-arq','Teste','https://example.invalid/s','Apenas teste','https://example.invalid/mod-arq.jpg','Exemplo',true);`);
	}

	beforeAll(async () => {
		await db.connect();
		photo = await sharp({
			create: { width: 12, height: 9, channels: 3, background: "red" },
		})
			.jpeg()
			.toBuffer();
		app = await startApplication(0, async (_to, _flow, value) => {
			token = value;
		});
		base = await app.getUrl();
		author = await register("modautor");
		reporter = await register("moddenuncia");
		moderator = await register("modmod");
		other = await register("modoutro");
		await db.query(
			"INSERT INTO vacation.moderator SELECT id FROM vacation.profile_public WHERE username='modmod'",
		);
	}, 30000);
	beforeEach(cleanup);
	afterAll(async () => {
		await cleanup();
		await db.query(`DELETE FROM vacation.archive_item WHERE id LIKE 'mod-%';
 DELETE FROM vacation.place_category WHERE place_id IN (SELECT id FROM vacation.place WHERE context='Moderação');
 DELETE FROM vacation.place WHERE context='Moderação';`);
		await db.query(
			"DELETE FROM vacation_auth.\"user\" WHERE email LIKE 'mod%@example.invalid'",
		);
		await app?.close();
		await db.end();
	});

	it("publicação removida e suas fotos param de abrir na hora", async () => {
		const id = await publish(author, "mod-ok");
		const { photos } = await (await fetch(`${base}/posts/${id}`)).json();
		const photoPath = photos[0].url.slice(4);
		expect(await status(photoPath)).toBe(200);
		const review = await report("post", id);

		// Sem regra, não remove.
		expect(await moderate({ id: review, action: "remove" })).toBe(400);
		expect(
			await moderate({ id: review, action: "remove", rule: "inventada" }),
		).toBe(400);
		// Quem não é moderador não decide.
		expect(
			await moderate({ id: review, action: "remove", rule: "spam" }, other),
		).toBe(403);
		expect(await moderate({ id: review, action: "remove", rule: "spam" })).toBe(
			201,
		);

		expect(await status(`/posts/${id}`)).toBe(404);
		expect(await status(photoPath)).toBe(404);
		// Nem o autor abre as fotos de uma publicação removida.
		expect(await status(photoPath, author)).toBe(404);
		expect((await place("mod-ok")).posts).toEqual([]);
		const map = await (await fetch(`${base}/exploration/map?${area}`)).json();
		expect(JSON.stringify(map)).not.toContain("mod-ok");
		const feed = await (await fetch(`${base}/exploration/feed?${area}`)).json();
		expect(
			feed.items.filter((i: { kind: string }) => i.kind === "post"),
		).toEqual([]);
		// Nada fica guardado no navegador: a remoção vale na próxima abertura.
		const page = await fetch(`${base}/places/mod-ok`);
		expect(page.headers.get("cache-control")).toBe("no-cache");
		const photoHead = await fetch(base + photoPath);
		expect(photoHead.headers.get("cache-control")).toBe("private, no-store");
		// As fotos ficam guardadas para a decisão poder ser desfeita.
		expect(
			(
				await db.query(
					"SELECT count(*)::int n FROM vacation.media WHERE post_id=$1 AND image IS NOT NULL",
					[id],
				)
			).rows[0].n,
		).toBe(1);
	});

	it("o autor recebe a regra descumprida, nunca quem denunciou", async () => {
		const id = await publish(author, "mod-ok");
		const review = await report("post", id);
		await moderate({ id: review, action: "remove", rule: "personal-data" });
		const forAuthor = await mine(author);
		expect(forAuthor.posts).toContainEqual(
			expect.objectContaining({
				id,
				removed: {
					title: "Dados pessoais ou pessoas identificáveis sem consentimento",
					description: expect.stringContaining("rostos"),
				},
			}),
		);
		const { rules, ...forReporter } = await mine(reporter);
		expect(rules).toHaveLength(6);
		expect(JSON.stringify(forReporter)).not.toContain(id);
		expect(JSON.stringify(forReporter)).not.toContain("Dados pessoais");
	});

	it("desfazer a remoção devolve a publicação, as fotos e a denúncia à fila", async () => {
		const id = await publish(author, "mod-ok");
		const { photos } = await (await fetch(`${base}/posts/${id}`)).json();
		const review = await report("post", id);
		await moderate({ id: review, action: "remove", rule: "spam" });
		const action = await lastAction(id);
		expect((await undo(action, other)).status).toBe(403);
		expect((await undo(action)).status).toBe(201);
		expect(await status(`/posts/${id}`)).toBe(200);
		expect(await status(photos[0].url.slice(4))).toBe(200);
		expect(await queued(review)).toBe(true);
		const forAuthor = await mine(author);
		expect(forAuthor.posts).toContainEqual(
			expect.objectContaining({ id, removed: null }),
		);
		// A decisão desfeita fica registrada, com quem desfez.
		const [row] = (
			await db.query(
				`SELECT a.undone_at IS NOT NULL AS undone,u.username FROM vacation.moderation_action a
 JOIN vacation.profile_public u ON u.id=a.undone_by WHERE a.id=$1`,
				[action],
			)
		).rows;
		expect(row).toEqual({ undone: true, username: "modmod" });
		expect((await undo(action)).status).toBe(409);
		// Arquivar a denúncia também pode ser desfeito.
		await moderate({ id: review, action: "dismiss" });
		expect(await queued(review)).toBe(false);
		expect((await undo(await lastAction(id))).status).toBe(201);
		expect(await queued(review)).toBe(true);
	});

	it("esconder lugar exige regra e pode ser desfeito", async () => {
		const review = await report("place", "mod-ok");
		expect(await moderate({ id: review, action: "hide" })).toBe(400);
		expect(
			await moderate({ id: review, action: "hide", rule: "sensitive-place" }),
		).toBe(201);
		expect(await status("/places/mod-ok")).toBe(404);
		expect((await undo(await lastAction("mod-ok"))).status).toBe(201);
		expect(await status("/places/mod-ok")).toBe(200);
	});

	it("aprovar e recusar sugestão podem ser desfeitos", async () => {
		const review = await report("proposal", "", {
			name: "Cachoeira Moderação",
			context: "Moderação",
			category: "nature",
			lat: 30.5,
			lon: 21.5,
		});
		const target = (
			await db.query("SELECT target FROM vacation.review WHERE id=$1", [review])
		).rows[0].target;
		await moderate({ id: review, action: "approve" });
		expect(await status(`/places/${target}`)).toBe(200);
		expect((await undo(await lastAction(target))).status).toBe(201);
		expect(await status(`/places/${target}`)).toBe(404);
		expect(await queued(review)).toBe(true);
		await moderate({ id: review, action: "dismiss" });
		expect(
			(
				await db.query("SELECT status FROM vacation.place WHERE id=$1", [
					target,
				])
			).rows[0].status,
		).toBe("refused");
		expect((await undo(await lastAction(target))).status).toBe(201);
		expect(
			(
				await db.query("SELECT status FROM vacation.place WHERE id=$1", [
					target,
				])
			).rows[0].status,
		).toBe("pending");
	});

	it("desfazer uma correção devolve nome, ponto e categoria; a mais recente sai primeiro", async () => {
		const review = await report("correction", "mod-ok", {
			name: "Mirante Corrigido",
			context: "Moderação",
			category: "parks",
			lat: 30.2,
			lon: 20.2,
		});
		await moderate({ id: review, action: "approve" });
		expect(await place("mod-ok")).toMatchObject({
			name: "Mirante Corrigido",
			latitude: 30.2,
			longitude: 20.2,
		});
		const correction = await lastAction("mod-ok");
		await send(moderator, "/community/sensitive", {
			place: "mod-ok",
			sensitive: true,
		});
		// A marcação de área sensível veio depois: precisa ser desfeita antes.
		const blocked = await undo(correction);
		expect(blocked.status).toBe(409);
		expect((await undo(await lastAction("mod-ok"))).status).toBe(201);
		expect((await undo(correction)).status).toBe(201);
		const back = await place("mod-ok");
		expect(back).toMatchObject({
			name: "Mirante Moderação",
			latitude: 30.0456,
			longitude: 20.0123,
		});
		expect(back.categories).toEqual(["sights"]);
	});

	it("área sensível mostra só a célula de 10 km; o exato fica com os moderadores", async () => {
		// Fora do ar, o vizinho parecido não interfere no aviso de duplicado abaixo.
		await db.query(
			"UPDATE vacation.place SET visible=false WHERE id='mod-dup'",
		);
		expect(
			(
				await send(other, "/community/sensitive", {
					place: "mod-ok",
					sensitive: true,
				})
			).status,
		).toBe(403);
		expect(
			(
				await send(moderator, "/community/sensitive", {
					place: "mod-ok",
					sensitive: true,
				})
			).status,
		).toBe(201);
		const pub = await place("mod-ok");
		expect(pub.latitude).toBeCloseTo(30.015, 6);
		expect(pub.longitude).toBeCloseTo(20.025, 6);
		// O ponto exato não aparece em nenhuma leitura pública.
		const exact = ["30.0456", "20.0123"];
		for (const path of [
			"/places/mod-ok",
			"/search?q=Mirante%20Modera%C3%A7%C3%A3o",
			"/data/places.geojson",
			`/exploration/feed?${area}`,
			`/exploration/map?${area}`,
		]) {
			const text = await (await fetch(base + path)).text();
			for (const n of exact) expect(text, path).not.toContain(n);
		}
		expect((await send(other, "/community/place/mod-ok")).status).toBe(403);
		const forModerator = await (
			await send(moderator, "/community/place/mod-ok")
		).json();
		expect(forModerator).toMatchObject({
			sensitive: true,
			exact: { latitude: 30.0456, longitude: 20.0123 },
		});
		// O aviso de duplicado continua comparando com o ponto exato.
		const dup = await send(other, "/community/review", {
			kind: "proposal",
			reason: "moderacao-teste",
			name: "Mirante Moderação",
			context: "Moderação",
			category: "sights",
			lat: 30.0456,
			lon: 20.0125,
		});
		expect(dup.status).toBe(409);
		expect((await undo(await lastAction("mod-ok"))).status).toBe(201);
		expect(await place("mod-ok")).toMatchObject({
			latitude: 30.0456,
			longitude: 20.0123,
		});
	});

	it("unir lugares leva publicações, salvos, acervo e categorias, e pode ser desfeito", async () => {
		const post = await publish(author, "mod-dup");
		await send(other, "/community/save", {
			kind: "place",
			target: "mod-dup",
			save: true,
		});
		const review = await report("place", "mod-dup");
		const queue = (await mine(moderator)).reviews.find(
			(r: { id: string }) => r.id === review,
		);
		expect(queue.similar).toContainEqual(
			expect.objectContaining({ id: "mod-ok" }),
		);
		expect(
			await moderate({ id: review, action: "merge", into: "mod-dup" }),
		).toBe(400);
		expect(
			await moderate({ id: review, action: "merge", into: "mod-ok" }),
		).toBe(201);

		// O endereço antigo leva ao lugar que ficou.
		const merged = await place("mod-dup");
		expect(merged.id).toBe("mod-ok");
		expect(merged.posts.map((p: { id: string }) => p.id)).toEqual([post]);
		expect(merged.archive).toHaveLength(1);
		expect(merged.categories).toEqual(["nature", "sights"]);
		const saved = (await mine(other)).saved.map((s: { id: string }) => s.id);
		expect(saved).toContain("mod-ok");
		expect(saved).not.toContain("mod-dup");
		const map = await (await fetch(`${base}/exploration/map?${area}`)).json();
		expect(map.markers.map((m: { placeId: string }) => m.placeId)).toEqual([
			"mod-ok",
		]);

		expect((await undo(await lastAction("mod-dup"))).status).toBe(201);
		const back = await place("mod-dup");
		expect(back.id).toBe("mod-dup");
		expect(back.posts.map((p: { id: string }) => p.id)).toEqual([post]);
		expect(back.archive).toHaveLength(1);
		expect((await place("mod-ok")).categories).toEqual(["sights"]);
		const savedBack = (await mine(other)).saved.map(
			(s: { id: string }) => s.id,
		);
		expect(savedBack).toEqual(["mod-dup"]);
	});

	it("unir uma sugestão pendente leva a publicação do autor para o lugar aprovado", async () => {
		const review = await report("proposal", "", {
			name: "Mirante Moderação Novo",
			context: "Moderação",
			category: "sights",
			lat: 30.0457,
			lon: 20.0123,
			confirm: true,
		});
		const target = (
			await db.query("SELECT target FROM vacation.review WHERE id=$1", [review])
		).rows[0].target;
		// O autor da sugestão é quem denunciou aqui: publica no lugar pendente.
		const post = await publish(reporter, target);
		expect(await status(`/posts/${post}`)).toBe(404);
		expect(
			await moderate({ id: review, action: "merge", into: "mod-ok" }),
		).toBe(201);
		expect(await status(`/posts/${post}`)).toBe(200);
		expect(
			(await place("mod-ok")).posts.map((p: { id: string }) => p.id),
		).toEqual([post]);
		const suggestions = (await mine(reporter)).suggestions;
		expect(suggestions).toContainEqual(
			expect.objectContaining({ id: review, outcome: "merge" }),
		);
	});
});
