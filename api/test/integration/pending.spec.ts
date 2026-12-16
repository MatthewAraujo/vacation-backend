// MAT-72 · Publicar em lugar novo ainda não aprovado (RN-PLC-10, Especificação 0.2):
// enquanto o lugar está pendente, só o autor vê a publicação; se o lugar for recusado,
// o autor escolhe outro. O lugar só pode ser trocado quando foi recusado.
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import sharp from "sharp";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startApplication } from "../../src/application";

const socket = process.env.VACATION_SOCKET;
const origin = "http://127.0.0.1:5261";

describe.skipIf(!socket)("Publicação em lugar pendente", () => {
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
	let photo: Buffer;

	async function send(
		cookie: string,
		path: string,
		body?: object | FormData,
		method = body ? "POST" : "GET",
	) {
		const form = body instanceof FormData;
		return fetch(base + path, {
			method,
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
	async function suggest(cookie: string, name: string, lon: number) {
		const r = await send(cookie, "/community/review", {
			kind: "proposal",
			reason: "pendente-teste",
			name,
			context: "Teste",
			category: "sights",
			lat: 40,
			lon,
		});
		expect(r.status).toBe(201);
		return (await r.json()) as {
			id: string;
			place: { id: string; status: string };
		};
	}
	function post(place: string, id = "", withPhoto = true) {
		const f = new FormData();
		f.set("place", place);
		f.set("confirm", "true");
		f.set("date", "2025-11");
		f.set("title", "Pendente teste");
		f.set("id", id);
		f.set("order", JSON.stringify([{ alt: "teste" }]));
		if (withPhoto)
			f.append("photos", new Blob([new Uint8Array(photo)]), "photo.jpg");
		return f;
	}
	async function publish(cookie: string, place: string) {
		const r = await send(cookie, "/community/post", post(place));
		return { status: r.status, id: r.ok ? (await r.json()).id : "" };
	}
	const publicPost = (id: string) => fetch(`${base}/posts/${id}`);
	const own = async (cookie: string, id: string) =>
		send(cookie, `/community/post/${id}`);
	const mine = async (cookie: string) =>
		(await send(cookie, "/community/mine")).json();
	// Lugar aprovado de referência, para onde o autor muda depois da recusa.
	const approvedPlace = "pend-ok";

	async function cleanup() {
		await db.query(`DELETE FROM vacation.media WHERE post_id IN (SELECT id FROM vacation.post WHERE title='Pendente teste');
 DELETE FROM vacation.post WHERE title='Pendente teste';
 DELETE FROM vacation.review WHERE reason='pendente-teste';
 DELETE FROM vacation.place_category WHERE place_id IN (SELECT id FROM vacation.place WHERE context='Teste');
 DELETE FROM vacation.place WHERE context='Teste';`);
		await db.query(
			"INSERT INTO vacation.place(id,name,context,point,visible) VALUES ($1,'Mirante aprovado','Teste',ST_Point(10,40,4326),true)",
			[approvedPlace],
		);
	}

	beforeAll(async () => {
		await db.connect();
		photo = await sharp({
			create: { width: 12, height: 9, channels: 3, background: "blue" },
		})
			.jpeg()
			.toBuffer();
		app = await startApplication(0, async (_to, _flow, value) => {
			token = value;
		});
		base = await app.getUrl();
		author = await register("pendautor");
		other = await register("pendoutro");
		moderator = await register("pendmod");
		await db.query(
			"INSERT INTO vacation.moderator SELECT id FROM vacation.profile_public WHERE username='pendmod'",
		);
	}, 30000);
	beforeEach(cleanup);
	afterAll(async () => {
		await db.query(
			"DELETE FROM vacation_auth.\"user\" WHERE email LIKE 'pend%@example.invalid'",
		);
		await cleanup();
		await db.query("DELETE FROM vacation.place WHERE id=$1", [approvedPlace]);
		await app?.close();
		await db.end();
	});

	it("enquanto o lugar está pendente, só o autor vê a publicação", async () => {
		const { place } = await suggest(author, "Mirante Pendente Teste", 11);
		expect(place.status).toBe("pending");
		const created = await publish(author, place.id);
		expect(created.status).toBe(201);

		// Visitante e outro usuário não veem nada.
		expect((await publicPost(created.id)).status).toBe(404);
		expect((await fetch(`${base}/places/${place.id}`)).status).toBe(404);
		expect((await own(other, created.id)).status).toBe(404);
		const search = await (
			await fetch(`${base}/search?q=Mirante%20Pendente%20Teste`)
		).json();
		expect(search.items).toEqual([]);
		const map = await (
			await fetch(
				`${base}/exploration/map?west=10&east=12&south=39&north=41&zoom=12`,
			)
		).json();
		expect(JSON.stringify(map)).not.toContain(place.id);
		const profile = await (
			await fetch(`${base}/auth/profiles/pendautor?posts=1`)
		).json();
		expect(JSON.stringify(profile)).not.toContain(created.id);

		// O autor vê a publicação, as fotos e o estado do lugar.
		const mineAuthor = await mine(author);
		expect(mineAuthor.posts).toContainEqual(
			expect.objectContaining({
				id: created.id,
				name: "Pendente teste",
				placeStatus: "pending",
			}),
		);
		const view = await own(author, created.id);
		expect(view.status).toBe(200);
		const body = await view.json();
		expect(body.place).toMatchObject({ id: place.id, status: "pending" });
		const photoUrl = base + body.photos[0].url.slice(4);
		expect(
			(await fetch(photoUrl, { headers: { cookie: author } })).status,
		).toBe(200);
		expect((await fetch(photoUrl, { headers: { cookie: other } })).status).toBe(
			404,
		);
		expect((await fetch(photoUrl)).status).toBe(404);

		// Outra pessoa não publica no lugar pendente de alguém.
		expect((await publish(other, place.id)).status).toBe(404);

		// Aprovado, a publicação aparece para todos.
		const review = (
			await db.query("SELECT id FROM vacation.review WHERE target=$1", [
				place.id,
			])
		).rows[0].id;
		expect(
			(
				await send(moderator, "/community/moderate", {
					id: review,
					action: "approve",
				})
			).status,
		).toBe(201);
		expect((await publicPost(created.id)).status).toBe(200);
		expect((await fetch(photoUrl)).status).toBe(200);
		const after = await (
			await fetch(
				`${base}/exploration/map?west=10&east=12&south=39&north=41&zoom=12`,
			)
		).json();
		expect(JSON.stringify(after)).toContain(place.id);
	});

	it("o lugar só pode ser trocado depois de recusado", async () => {
		const { place } = await suggest(author, "Praia Recusada Teste", 12);
		const created = await publish(author, place.id);
		expect(created.status).toBe(201);

		// Pendente: trocar de lugar é recusado.
		const early = await send(
			author,
			"/community/post",
			post(approvedPlace, created.id),
		);
		expect(early.status).toBe(409);

		// Recusado: a publicação segue só para o autor, que escolhe outro lugar.
		const review = (
			await db.query("SELECT id FROM vacation.review WHERE target=$1", [
				place.id,
			])
		).rows[0].id;
		expect(
			(
				await send(moderator, "/community/moderate", {
					id: review,
					action: "dismiss",
				})
			).status,
		).toBe(201);
		expect((await mine(author)).posts).toContainEqual(
			expect.objectContaining({ id: created.id, placeStatus: "refused" }),
		);
		expect((await publicPost(created.id)).status).toBe(404);
		// Ninguém publica num lugar recusado, nem o autor.
		expect((await publish(author, place.id)).status).toBe(404);
		// Outra pessoa não muda a publicação.
		expect(
			(await send(other, "/community/post", post(approvedPlace, created.id)))
				.status,
		).toBe(403);

		const moved = await send(
			author,
			"/community/post",
			post(approvedPlace, created.id),
		);
		expect(moved.status).toBe(201);
		const moved2 = await (await publicPost(created.id)).json();
		expect(moved2.place.id).toBe(approvedPlace);

		// Num lugar aprovado, o lugar volta a ficar fixo.
		const { place: another } = await suggest(author, "Outro Lugar Teste", 13);
		expect(
			(await send(author, "/community/post", post(another.id, created.id)))
				.status,
		).toBe(409);
	});

	it("conta excluída recusa as próprias sugestões pendentes", async () => {
		const temp = await register("pendtemp");
		const { place } = await suggest(temp, "Sugestão Órfã Teste", 14);
		await db.query(
			"DELETE FROM vacation_auth.\"user\" WHERE email='pendtemp@example.invalid'",
		);
		const row = (
			await db.query(
				"SELECT status,suggested_by,visible FROM vacation.place WHERE id=$1",
				[place.id],
			)
		).rows[0];
		expect(row).toEqual({
			status: "refused",
			suggested_by: null,
			visible: false,
		});
	});
});
