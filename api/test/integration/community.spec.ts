import { randomUUID } from "node:crypto";
import { Client } from "pg";
import sharp from "sharp";
import { expect, it } from "vitest";
import { startApplication } from "../../src/application";

it.skipIf(!process.env.VACATION_SOCKET)(
	"publishes, saves, moderates and removes private data",
	async () => {
		const host = process.env.VACATION_SOCKET;
		if (!host?.match(/^\/tmp\/vacation-\w+\/socket$/))
			throw Error("test socket only");
		const db = new Client({
			host,
			database: "vacation_test",
			user: "postgres",
		});
		await db.connect();
		let token = "";
		const app = await startApplication(0, async (_to, _flow, value) => {
			token = value;
		});
		const base = await app.getUrl();
		const origin = "http://127.0.0.1:5261";
		const password = randomUUID();
		async function send(
			cookie: string,
			path: string,
			body?: object,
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
			const result = await send("", "/auth/sign-up/email", {
				email: `${name}@example.invalid`,
				username: name,
				birthDate: "1990-01-01",
				terms: "2026-12-16-rascunho",
				password,
			});
			expect(result.ok).toBe(true);
			expect((await send("", "/auth/confirm-email", { token })).ok).toBe(true);
			const login = await send("", "/auth/sign-in/email", {
				email: `${name}@example.invalid`,
				password,
			});
			const cookie = login.headers.getSetCookie()[0].split(";")[0];
			expect(
				(
					await send(cookie, "/auth/profile", {
						username: name,
						displayName: name,
					})
				).ok,
			).toBe(true);
			return cookie;
		}
		try {
			const a = await register("writer"),
				b = await register("reviewer");
			const action = (cookie: string, path: string, body?: object) =>
				send(cookie, `/community/${path}`, body);
			expect((await action("", "mine")).status).toBe(401);
			const proposal = {
				kind: "proposal",
				reason: "Sugestão",
				name: "Local de teste",
				context: "Brasil",
				lat: -18,
				lon: -46,
				category: "nature",
			};
			const pending = await (await action(a, "review", proposal)).json();
			expect((await action(a, "review", proposal)).status).toBe(409);
			const approve = { id: pending.id, action: "approve" };
			expect((await action(a, "moderate", approve)).status).toBe(403);
			await db.query(
				"INSERT INTO vacation.moderator SELECT id FROM vacation.profile_public WHERE username='reviewer'",
			);
			expect((await action(b, "moderate", approve)).ok).toBe(true);
			expect((await action(a, "review", proposal)).status).toBe(409);
			const correction = {
				...proposal,
				kind: "correction",
				target: pending.id,
				name: "Nome corrigido",
			};
			const firstReview = await (await action(a, "review", correction)).json();
			const stale = await (
				await action(a, "review", { ...correction, name: "Outra proposta" })
			).json();
			expect(
				(await action(b, "moderate", { id: firstReview.id, action: "approve" }))
					.status,
			).toBe(201);
			expect(
				(await action(b, "moderate", { id: stale.id, action: "approve" }))
					.status,
			).toBe(409);
			expect(
				(await (await fetch(`${base}/places/${pending.id}`)).json()).name,
			).toBe("Nome corrigido");
			const photo = await sharp({
				create: { width: 15, height: 12, channels: 3, background: "red" },
			})
				.jpeg()
				.withMetadata()
				.toBuffer();
			function form(id = "", size = 1) {
				const f = new FormData();
				f.set("place", pending.id);
				f.set("confirm", "true");
				f.set("date", "2025-11");
				f.set("id", id);
				f.set(
					"order",
					JSON.stringify(
						Array.from({ length: size }, () => ({ alt: "teste" })),
					),
				);
				for (let n = 0; n < size; n++)
					f.append("photos", new Blob([new Uint8Array(photo)]), "photo.jpg");
				return f;
			}
			expect((await action(a, "post", form("", 0))).status).toBe(400);
			expect((await action(a, "post", form("", 11))).ok).toBe(false);
			const created = await action(a, "post", form("", 10));
			expect(created.status).toBe(201);
			const { id } = await created.json();
			const read = async () => (await fetch(`${base}/posts/${id}`)).json();
			const first = await read();
			expect(first.photos.length).toBe(10);
			const profile = await (
				await fetch(`${base}/auth/profiles/writer?posts=1`)
			).json();
			expect(profile.posts[0].id).toBe(id);
			expect(profile).not.toHaveProperty("email");
			const url = base + first.photos[0].url.slice(4);
			const image = await fetch(url);
			expect(image.status).toBe(200);
			expect(
				(await sharp(Buffer.from(await image.arrayBuffer())).metadata()).exif,
			).toBeUndefined();
			expect((await action(b, "post", form(id))).status).toBe(403);
			const edit = form(id, 0);
			edit.set("order", JSON.stringify(first.photos.slice(0, 2).reverse()));
			expect((await action(a, "post", edit)).ok).toBe(true);
			expect((await read()).photos[1].url).toBe(first.photos[0].url);
			for (const kind of ["post", "place", "post"])
				expect(
					(
						await action(a, "save", {
							kind,
							target: kind === "post" ? id : pending.id,
							save: true,
						})
					).ok,
				).toBe(true);
			expect((await (await action(a, "mine")).json()).saved.length).toBe(2);
			expect((await (await action(b, "mine")).json()).saved.length).toBe(0);
			const issue = await (
				await action(a, "review", {
					kind: "post",
					target: id,
					reason: "Revisar",
				})
			).json();
			expect(
				// Etapa 7: publicação se remove com a regra descumprida.
				(
					await action(b, "moderate", {
						id: issue.id,
						action: "remove",
						rule: "spam",
					})
				).ok,
			).toBe(true);
			expect((await fetch(url)).status).toBe(404);
			expect((await action(a, "post", form(id))).status).toBe(403);
			expect(
				(await send(b, `/community/post/${id}`, undefined, "DELETE")).status,
			).toBe(403);
			expect(
				(await send(a, `/community/post/${id}`, undefined, "DELETE")).ok,
			).toBe(true);
			const second = await (await action(a, "post", form())).json();
			expect(
				(
					await send(a, "/auth/delete-user", {
						confirm: "EXCLUIR",
						password: "incorrect",
					})
				).ok,
			).toBe(false);
			expect(
				(await send(a, "/auth/delete-user", { confirm: "EXCLUIR", password }))
					.ok,
			).toBe(true);
			expect((await action(a, "mine")).status).toBe(401);
			expect((await fetch(`${base}/posts/${second.id}`)).status).toBe(404);
			expect((await fetch(`${base}/places/${pending.id}`)).ok).toBe(true);
		} finally {
			await app.close();
			await db.end();
		}
	},
	20000,
);
