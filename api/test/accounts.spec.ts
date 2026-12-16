import { expect, it } from "vitest";
import { mailContent } from "../src/identity/mail";
import { accountPage } from "../src/identity/pages";
import {
	safeReturn,
	strongPassword,
	termsVersion,
	validUsername,
} from "../src/identity/policy";

const origin = "http://127.0.0.1:5261";
const anonymous = async () => Response.json({ user: null });
it("rejects reserved names, common passwords and external destinations", () => {
	for (const name of ["Admin", "Suporte", "MODERADOR", "Vacation"])
		expect(validUsername(name)).toBe(false);
	expect(validUsername("Maria_7")).toBe(true);
	for (const pass of [
		"short",
		"password123456",
		"123456789012",
		"aaaaaaaaaaaa",
	])
		expect(strongPassword(pass)).toBe(false);
	expect(strongPassword("folhadeoutono")).toBe(true);
	for (const path of [
		"https://other.invalid",
		"//other.invalid",
		"/\\other.invalid",
		"/ab/..//other.invalid",
		"/\n/other.invalid",
	])
		expect(safeReturn(path)).toBe("/");
	expect(safeReturn("/?map=rio#galeria")).toBe("/?map=rio#galeria");
});
it("keeps legal pages public and records the displayed version in the form", async () => {
	for (const path of ["/termos/", "/privacidade/", "/conta/criar/"]) {
		const html = await (
			await accountPage(new Request(origin + path), origin, anonymous)
		).text();
		expect(html).toContain(termsVersion);
	}
});
it("escapes public profile fields and only offers editing to the owner", async () => {
	for (const owner of [true, false]) {
		const profile = {
			username: "Maria",
			displayName: "Maria",
			bio: "<script>alert(1)</script>",
		};
		const response = await accountPage(
			new Request(`${origin}/@maria`),
			origin,
			async (r) =>
				Response.json(
					r.url.endsWith("/me")
						? {
								user: owner
									? { profile, email: "private@example.invalid" }
									: null,
							}
						: profile,
				),
		);
		const html = await response.text();
		expect(html).toContain("&lt;script&gt;");
		expect(html).not.toContain("private@example.invalid");
		expect(html.includes("Editar perfil")).toBe(owner);
	}
});
it("only confirms via a same-origin form submission", async () => {
	const href = mailContent(origin, "verify", "sample").text.split("\n")[1];
	const calls: string[] = [];
	const handler = async (r: Request) => {
		calls.push(r.method);
		return Response.json({ user: null });
	};
	const html = await (
		await accountPage(new Request(href), origin, handler)
	).text();
	expect(html).toContain('value="sample"');
	expect(calls).toEqual(["GET"]);
	for (const site of ["http://outside.invalid", origin]) {
		const response = await accountPage(
			new Request(href, {
				method: "POST",
				headers: { origin: site },
				body: new URLSearchParams({ action: "confirm-email", token: "sample" }),
			}),
			origin,
			handler,
		);
		expect(response.status).toBe(site === origin ? 303 : 403);
	}
	expect(calls).toEqual(["GET", "GET", "POST"]);
});
it("keeps login redirects local and passes the session cookie through", async () => {
	for (const [next, destination] of [
		["/?map=rio", "/?map=rio"],
		["//outside.invalid", "/"],
	]) {
		const request = new Request(
			`${origin}/conta/entrar/?next=${encodeURIComponent(next)}`,
			{
				method: "POST",
				headers: { origin },
				body: new URLSearchParams({
					action: "sign-in/email",
					email: "test@example.invalid",
					password: "a sample password",
				}),
			},
		);
		const response = await accountPage(request, origin, async (r) => {
			if (r.method === "GET") return anonymous();
			expect(new URL(r.url).pathname).toBe("/auth/sign-in/email");
			return Response.json(
				{ ok: true },
				{ headers: { "set-cookie": "demo=example; HttpOnly" } },
			);
		});
		expect(response.status).toBe(303);
		expect(response.headers.get("location")).toBe(destination);
		expect(response.headers.get("set-cookie")).toContain("HttpOnly");
	}
});
it("does not forward a different form action or expose a submitted password", async () => {
	for (const action of ["profile", "sign-up/email"]) {
		const request = new Request(`${origin}/conta/criar/`, {
			method: "POST",
			headers: { origin },
			body: new URLSearchParams({
				action,
				password: "sample password",
				username: "maria",
			}),
		});
		const result = await accountPage(request, origin, async (r) =>
			r.method === "GET"
				? anonymous()
				: Response.json({ code: "TERMS_REQUIRED" }, { status: 400 }),
		);
		const html = await result.text();
		expect(html).not.toContain("sample password");
		if (action === "profile") expect(result.status).toBe(400);
		else expect(html).toContain("Aceite os termos");
	}
});

it("applies the age cutoff at midnight in São Paulo and rejects impossible dates", async () => {
	const { isAdult } = await import("../src/identity/policy.js");
	const midnight = new Date("2026-12-16T03:00:00Z");
	expect(isAdult("2008-12-16", midnight)).toBe(true);
	expect(isAdult("2008-12-16", new Date(+midnight - 1))).toBe(false);
	for (const value of [
		"2008-12-17",
		"2007-02-29",
		"2000-13-02",
		"0000-01-01",
		"2028-02-01",
		"",
		null,
	])
		expect(isAdult(value, midnight)).toBe(false);
});
it("requires an ASCII username of 3 to 20 characters", () => {
	for (const name of ["ab", "ábc", "a-b", "a".repeat(21), "Maria "])
		expect(validUsername(name)).toBe(false);
	for (const name of ["Ab_", "m".repeat(20)])
		expect(validUsername(name)).toBe(true);
});
it("offers cancellation only after signing back in and requires explicit submission", async () => {
	const actions: string[] = [];
	const handler = async (r: Request) => {
		actions.push(new URL(r.url).pathname);
		return Response.json({ user: null, pendingUntil: "2026-12-30T15:00:00Z" });
	};
	const html = await (
		await accountPage(new Request(`${origin}/conta/`), origin, handler)
	).text();
	expect(html).toContain("Cancelar exclusão");
	expect(html).not.toContain("Trocar senha");
	expect(actions).toEqual(["/auth/me"]);
	const response = await accountPage(
		new Request(`${origin}/conta/`, {
			method: "POST",
			headers: { origin },
			body: new URLSearchParams({ action: "cancel-deletion" }),
		}),
		origin,
		handler,
	);
	expect(response.status).toBe(303);
	expect(actions.at(-1)).toBe("/auth/cancel-deletion");
});
