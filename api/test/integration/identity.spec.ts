import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApplication } from "../../src/application";
import { IdentityService } from "../../src/identity/identity.service";
import { expireAccounts } from "../../src/identity/lifecycle";

describe.skipIf(!process.env.VACATION_SOCKET)("identity", () => {
	let app: Awaited<ReturnType<typeof startApplication>>;
	let base: string;
	const origin = "http://127.0.0.1:5261";
	const password = randomBytes(24).toString("hex");
	const email = "identity@example.invalid";
	const credentials = { email, password };
	const inbox = new Map<string, string>();
	beforeAll(async () => {
		app = await startApplication(0, async (address, flow, token) => {
			if (flow === "verify") inbox.set(address, token);
		});
		base = await app.getUrl();
	});
	afterAll(async () => {
		await app?.close();
	});
	function send(path: string, body?: object, cookie = "", site = origin) {
		return fetch(`${base}/auth/${path}`, {
			method: body ? "POST" : "GET",
			headers: { origin: site, "content-type": "application/json", cookie },
			body: body ? JSON.stringify(body) : undefined,
			redirect: "manual",
		});
	}
	async function register(address: string, username = "demoUser") {
		const r = await send("sign-up/email", {
			email: address,
			password,
			username,
			birthDate: "1990-01-01",
			terms: "2026-12-16-rascunho",
		});
		expect(r.status).toBe(200);
		expect(await r.json()).toEqual({ ok: true });
		expect(
			(await send("confirm-email", { token: inbox.get(address) })).ok,
		).toBe(true);
		const login = await send("sign-in/email", { email: address, password });
		const header = login.headers
			.getSetCookie()
			.find((h) => h.includes("session_token"));
		expect(Boolean(header?.match(/httponly/i))).toBe(true);
		return header?.split(";")[0] ?? "";
	}
	it("registers, edits, signs out and signs back in", async () => {
		const c = await register(email);
		const result = await app
			.get(IdentityService)
			.database?.query(
				'SELECT adult_at,terms_version,terms_at FROM vacation_auth."user" WHERE email=$1',
				[email],
			);
		expect(result?.rows[0].terms_version).toBe("2026-12-16-rascunho");
		expect(result?.rows[0].adult_at).toBeInstanceOf(Date);
		expect(result?.rows[0].terms_at).toBeInstanceOf(Date);
		expect(
			(
				await send(
					"profile",
					{ username: "demoUser", displayName: "Demo", bio: "x".repeat(201) },
					c,
				)
			).status,
		).toBe(400);
		expect((await (await send("me", undefined, c)).json()).user.email).toBe(
			email,
		);
		expect(
			(await send("profile", { username: "demoUser", displayName: "Demo" }, c))
				.status,
		).toBe(200);
		expect(
			(
				await send(
					"profile",
					{
						username: "demoUser",
						displayName: "Visitante 世界",
						bio: "<b>Rio</b>",
					},
					c,
				)
			).status,
		).toBe(200);
		expect(await (await send("profiles/demouser")).json()).toEqual({
			username: "demoUser",
			displayName: "Visitante 世界",
			bio: "<b>Rio</b>",
		});
		expect((await send("sign-out", {}, c)).status).toBe(200);
		expect((await (await send("me", undefined, c)).json()).user).toBeNull();
		expect(
			(await send("profile", { username: "demoUser", displayName: "Demo" }, c))
				.status,
		).toBe(401);
		expect(
			(await send("sign-in/email", { email, password: "invalid" })).ok,
		).toBe(false);
		const login = await send("sign-in/email", credentials);
		expect(login.ok).toBe(true);
		const renewed = login.headers.getSetCookie()[0].split(";")[0];
		expect(
			(await (await send("me", undefined, renewed)).json()).user.profile
				.username,
		).toBe("demoUser");
	});
	it("reserves one username across concurrent profiles", async () => {
		const results = await Promise.all(
			["Unique", "unique"].map((username, i) =>
				send("sign-up/email", {
					email: `race${i}@example.invalid`,
					password,
					username,
					birthDate: "1990-01-01",
					terms: "2026-12-16-rascunho",
				}),
			),
		);
		expect(results.filter((r) => r.ok)).toHaveLength(1);
		expect((await send("profiles/unique")).status).toBe(404);
		const address = inbox.has("race0@example.invalid")
			? "race0@example.invalid"
			: "race1@example.invalid";
		expect(
			(await send("confirm-email", { token: inbox.get(address) })).ok,
		).toBe(true);
		expect((await send("profiles/unique")).ok).toBe(true);
	});
	it("revokes the other session when changing a password", async () => {
		const body = { email: "sessions@example.invalid", password };
		const first = await register(body.email, "sessions");
		const second = await send("sign-in/email", body);
		const cookie = (r: Response) => r.headers.getSetCookie()[0].split(";")[0];
		expect(
			(
				await send(
					"change-password",
					{
						currentPassword: password,
						newPassword: randomBytes(24).toString("hex"),
					},
					first,
				)
			).ok,
		).toBe(true);
		expect(
			(await (await send("me", undefined, cookie(second))).json()).user,
		).toBeNull();
	});
	it("requires same origin and restricts provider endpoints", async () => {
		expect(
			(await send("sign-up/email", credentials, "", "https://outside.invalid"))
				.status,
		).toBe(403);
		expect((await send("get-session")).status).toBe(404);
	});
	it("keeps social login out of the MVP", async () => {
		expect((await send("sign-in/social", {})).status).toBe(404);
	});
	it("rejects a minor before reserving any name and expires pending registrations", async () => {
		const db = app.get(IdentityService).database;
		if (!db) throw Error("missing db");
		const signup = {
			username: "pending",
			email: "pending@example.invalid",
			password,
			terms: "2026-12-16-rascunho",
			birthDate: "2018-12-16",
		};
		expect((await send("sign-up/email", signup)).status).toBe(400);
		expect(inbox.has(signup.email)).toBe(false);
		expect(
			(
				await db.query('SELECT id FROM vacation_auth."user" WHERE email=$1', [
					signup.email,
				])
			).rowCount,
		).toBe(0);
		expect(
			(await send("sign-up/email", { ...signup, birthDate: "1990-02-02" })).ok,
		).toBe(true);
		expect(
			(await send("sign-in/email", { email: signup.email, password })).ok,
		).toBe(false);
		await db.query(
			`UPDATE vacation_auth."user" SET "createdAt"=now()-interval '7 days' WHERE email=$1`,
			[signup.email],
		);
		expect(
			(await send("confirm-email", { token: inbox.get(signup.email) })).ok,
		).toBe(false);
		await expireAccounts(db);
		expect(
			(
				await db.query('SELECT id FROM vacation_auth."user" WHERE email=$1', [
					signup.email,
				])
			).rowCount,
		).toBe(0);
	});
	it("hides immediately, cancels explicitly and purges after the deadline", async () => {
		const db = app.get(IdentityService).database;
		if (!db) throw Error("missing db");
		const address = "retire@example.invalid";
		const initial = await register(address, "retire");
		const login = async () => {
			const response = await send("sign-in/email", {
				email: address,
				password,
			});
			expect((await response.json()).pending).toBe(true);
			return response.headers.getSetCookie()[0].split(";")[0];
		};
		const remove = async (cookie: string) =>
			expect(
				(await send("delete-user", { password, confirm: "EXCLUIR" }, cookie))
					.ok,
			).toBe(true);
		await remove(initial);
		expect((await send("profiles/retire")).status).toBe(404);
		expect((await send("cancel-deletion", {}, initial)).status).toBe(401);
		const pending = await login();
		expect(
			(
				await send(
					"profile",
					{ username: "retire", displayName: "Hidden" },
					pending,
				)
			).status,
		).toBe(401);
		expect((await send("cancel-deletion", {}, pending)).ok).toBe(true);
		expect((await send("profiles/retire")).ok).toBe(true);
		await remove(pending);
		const late = await login();
		await db.query(
			`UPDATE vacation_auth."user" SET deletion_at=now()-interval '14 days' WHERE email=$1`,
			[address],
		);
		expect((await send("cancel-deletion", {}, late)).ok).toBe(false);
		await expireAccounts(db);
		await expireAccounts(db);
		expect(
			(
				await db.query('SELECT id FROM vacation_auth."user" WHERE email=$1', [
					address,
				])
			).rowCount,
		).toBe(0);
		expect(
			(await send("availability?username=retire").then((r) => r.json()))
				.available,
		).toBe(true);
	}, 15000);
});
