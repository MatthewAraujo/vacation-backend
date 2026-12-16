import { randomUUID } from "node:crypto";
import { expect, it, vi } from "vitest";
import { IdentityService } from "../src/identity/identity.service";
import { termsVersion } from "../src/identity/policy";

const { store, dispatch } = vi.hoisted(() => ({
	store: {
		user: [] as Record<string, unknown>[],
		session: [],
		account: [],
		verification: [],
	},
	dispatch: {
		handle: undefined as undefined | ((r: Request) => Promise<Response>),
	},
}));
vi.mock("better-auth/node", () => ({
	toNodeHandler: (handle: typeof dispatch.handle) => {
		dispatch.handle = handle;
		return () => {};
	},
}));
vi.mock("better-auth", async () => {
	const { betterAuth } =
		await vi.importActual<
			typeof import("better-auth", { with: { "resolution-mode": "import" }})
		>("better-auth");
	const { memoryAdapter } = await import("better-auth/adapters/memory");
	return {
		betterAuth: (options: Parameters<typeof betterAuth>[0]) =>
			betterAuth({ ...options, database: memoryAdapter(store) }),
	};
});
vi.mock("pg", () => ({
	Pool: class {
		async query(sql: string, values: string[]) {
			if (sql.startsWith('UPDATE vacation_auth."user" SET deletion_at=')) {
				const user = store.user.find((row) => row.id === values[0]);
				if (!user) return { rowCount: 0 };
				if (sql.includes("deletion_at=NULL")) {
					if (!user.deletion_at) return { rowCount: 0 };
					user.deletion_at = null;
				} else {
					if (user.deletion_at) return { rowCount: 0 };
					user.deletion_at = new Date();
					store.session.splice(0);
				}
				return { rowCount: 1 };
			}
			if (sql.includes("FROM vacation.profile_public"))
				return { rows: [], rowCount: 0 };
			if (sql.startsWith("DELETE FROM vacation_auth.attempt"))
				return { rowCount: 1 };
			throw new Error("Unexpected SQL");
		}
		async connect() {
			return { query: async () => ({ rows: [{ id: 1 }] }), release: () => {} };
		}
		async end() {}
	},
}));

it("runs email verification and login through Better Auth without network or persistent storage", async () => {
	vi.stubEnv("VACATION_SOCKET", "test-only");
	const origin = "http://127.0.0.1:5261";
	vi.stubEnv("VACATION_WEB_ORIGIN", origin);
	const service = new IdentityService();
	const inbox = new Map<string, string>();
	service.delivery = async (_email, flow, token) => {
		inbox.set(flow, token);
	};
	try {
		await service.middleware();
		const send = async (path: string, data: object, cookie = "") => {
			if (!dispatch.handle) throw Error("missing handler");
			return dispatch.handle(
				new Request(`${origin}/auth/${path}`, {
					method: "POST",
					headers: { "content-type": "application/json", origin, cookie },
					body: JSON.stringify(data),
				}),
			);
		};
		const credentials = {
			email: "offline@example.invalid",
			password: randomUUID(),
		};
		const signup = {
			...credentials,
			username: "Offline",
			terms: termsVersion,
			birthDate: "1991-05-07",
		};
		expect(
			(await send("sign-up/email", { ...signup, birthDate: "2020-01-01" }))
				.status,
		).toBe(400);
		expect(store.user).toHaveLength(0);
		const created = await send("sign-up/email", signup);
		expect(created.status).toBe(200);
		expect(created.headers.has("set-cookie")).toBe(false);
		expect(store.user).toHaveLength(1);
		expect(store.user[0].terms_version).toBe(termsVersion);
		expect(JSON.stringify(store)).not.toContain(signup.birthDate);
		expect(inbox.has("verify")).toBe(true);
		const duplicate = await send("sign-up/email", {
			...signup,
			username: "Second",
		});
		expect(await duplicate.json()).toEqual(await created.json());
		expect(inbox.has("existing")).toBe(true);
		expect((await send("sign-in/email", credentials)).ok).toBe(false);
		const verified = await send("confirm-email", {
			token: inbox.get("verify"),
		});
		expect(verified.ok).toBe(true);
		expect(store.session).toHaveLength(0);
		const login = await send("sign-in/email", credentials);
		expect(login.ok).toBe(true);
		const cookie = login.headers.getSetCookie()[0].split(";")[0];
		expect(await service.session(cookie)).toBe(store.user[0].id);
		const unknown = await send("request-password-reset", {
			email: "absent@example.invalid",
		});
		expect(inbox.has("reset")).toBe(false);
		const known = await send("request-password-reset", {
			email: credentials.email,
		});
		expect(known.status).toBe(unknown.status);
		expect(await known.json()).toEqual(await unknown.json());
		expect(inbox.has("reset")).toBe(true);
		const reset = { token: inbox.get("reset"), newPassword: randomUUID() };
		expect((await send("reset-password", reset)).ok).toBe(true);
		expect((await send("reset-password", reset)).ok).toBe(false);
		expect(await service.session(cookie)).toBeUndefined();
		expect((await send("sign-in/email", credentials)).ok).toBe(false);
		credentials.password = reset.newPassword;
		const fresh = await send("sign-in/email", credentials);
		expect(fresh.ok).toBe(true);
		const renewed = fresh.headers.getSetCookie()[0].split(";")[0];
		expect(
			(
				await send(
					"delete-user",
					{ password: "invalid", confirm: "EXCLUIR" },
					renewed,
				)
			).ok,
		).toBe(false);
		expect(await service.session(renewed)).toBe(store.user[0].id);
		expect(
			(
				await send(
					"delete-user",
					{ password: credentials.password, confirm: "EXCLUIR" },
					renewed,
				)
			).ok,
		).toBe(true);
		expect(await service.session(renewed)).toBeUndefined();
		expect(await service.session(cookie)).toBeUndefined();
		const pending = await send("sign-in/email", credentials);
		expect((await pending.json()).pending).toBe(true);
		const restricted = pending.headers.getSetCookie()[0].split(";")[0];
		expect(await service.session(restricted)).toBeUndefined();
		expect(
			(
				await send(
					"change-password",
					{ currentPassword: credentials.password, newPassword: randomUUID() },
					restricted,
				)
			).status,
		).toBe(403);
		expect((await send("cancel-deletion", {}, renewed)).status).toBe(401);
		expect((await send("cancel-deletion", {}, restricted)).ok).toBe(true);
		expect(await service.session(restricted)).toBe(store.user[0].id);
		expect((await send("cancel-deletion", {}, restricted)).ok).toBe(false);
	} finally {
		await service.onModuleDestroy();
		vi.unstubAllEnvs();
	}
}, 15000);
