import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { startApplication } from "../../src/application";

it.skipIf(!process.env.VACATION_SOCKET)(
	"verifies mail and uses a reset link once without external delivery",
	async () => {
		const inbox = new Map<string, string>();
		const app = await startApplication(0, async (_address, flow, token) => {
			inbox.set(flow, token);
		});
		try {
			const base = await app.getUrl();
			const send = (path: string, data: object, cookie = "") =>
				fetch(`${base}/auth/${path}`, {
					method: "POST",
					headers: {
						origin: "http://127.0.0.1:5261",
						cookie,
						"Content-Type": "application/json",
					},
					body: JSON.stringify(data),
				});
			const email = "mail@example.invalid",
				password = randomUUID();
			const signup = await send("sign-up/email", {
				email,
				password,
				username: "mailtest",
				birthDate: "1990-01-01",
				terms: "2026-12-16-rascunho",
			});
			expect(signup.ok).toBe(true);
			expect(signup.headers.getSetCookie()).toHaveLength(0);
			let cookie = "";
			const me = async () =>
				(await (await fetch(`${base}/auth/me`, { headers: { cookie } })).json())
					.user;
			expect(await me()).toBeNull();
			expect(inbox.has("verify")).toBe(true);
			expect(
				(await send("confirm-email", { token: inbox.get("verify") })).ok,
			).toBe(true);
			expect(await me()).toBeNull();
			cookie = (await send("sign-in/email", { email, password })).headers
				.getSetCookie()[0]
				.split(";")[0];
			expect((await me()).verified).toBe(true);
			expect(
				(
					await send("request-password-reset", {
						email: "none@example.invalid",
					})
				).ok,
			).toBe(true);
			expect(inbox.has("reset")).toBe(false);
			expect((await send("request-password-reset", { email })).ok).toBe(true);
			expect(inbox.has("reset")).toBe(true);
			const change = { newPassword: randomUUID(), token: inbox.get("reset") };
			expect((await send("reset-password", change)).ok).toBe(true);
			expect((await send("reset-password", change)).ok).toBe(false);
			expect(await me()).toBeNull();
			expect((await send("sign-in/email", { email, password })).ok).toBe(false);
			expect(
				(await send("sign-in/email", { email, password: change.newPassword }))
					.ok,
			).toBe(true);
		} finally {
			await app.close();
		}
	},
	15000,
);
