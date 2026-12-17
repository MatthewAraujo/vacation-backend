import type { IncomingMessage } from "node:http";
import { describe, expect, it } from "vitest";
import { route, sessionToken } from "../../src/core/access/access-log";
import { clientIp, trustedHops } from "../../src/core/access/client-ip";

function req(socket: string, forwarded?: string, url = "/") {
	return {
		socket: { remoteAddress: socket },
		headers: forwarded === undefined ? {} : { "x-forwarded-for": forwarded },
		url,
		method: "GET",
	} as unknown as IncomingMessage;
}

describe("IP do cliente atrás de proxies (MAT-77)", () => {
	it("sem proxy confiável, ignora X-Forwarded-For", () => {
		expect(clientIp(req("10.0.0.9", "203.0.113.7"), 0)).toBe("10.0.0.9");
	});
	it("com um proxy, vale o último item repassado", () => {
		expect(clientIp(req("10.0.0.9", "203.0.113.7"), 1)).toBe("203.0.113.7");
	});
	it("com dois proxies (Vercel e Railway), pula o endereço do primeiro", () => {
		expect(clientIp(req("10.0.0.9", "203.0.113.7, 76.76.21.1"), 2)).toBe(
			"203.0.113.7",
		);
	});
	it("itens escritos pelo cliente antes dos proxies não valem", () => {
		expect(
			clientIp(req("10.0.0.9", "1.2.3.4, 203.0.113.7, 76.76.21.1"), 2),
		).toBe("203.0.113.7");
	});
	it("cabeçalho ausente, curto ou inválido cai no endereço disponível", () => {
		expect(clientIp(req("10.0.0.9"), 1)).toBe("10.0.0.9");
		expect(clientIp(req("10.0.0.9", "76.76.21.1"), 2)).toBe("76.76.21.1");
		expect(clientIp(req("10.0.0.9", "não-é-ip"), 1)).toBe("10.0.0.9");
	});
	it("tira o prefixo IPv4 em IPv6 e aceita IPv6", () => {
		expect(clientIp(req("::ffff:127.0.0.1"), 0)).toBe("127.0.0.1");
		expect(clientIp(req("10.0.0.9", "2001:db8::1"), 1)).toBe("2001:db8::1");
	});
	it("a configuração aceita só inteiros de 0 a 5", () => {
		expect(trustedHops(undefined)).toBe(0);
		expect(trustedHops("2")).toBe(2);
		for (const bad of ["-1", "1.5", "6", "x"])
			expect(() => trustedHops(bad)).toThrow();
	});
});

describe("registro de acesso", () => {
	it("guarda método e caminho sem a consulta", () => {
		expect(route(req("1.1.1.1", undefined, "/api/search?q=casa#x"))).toBe(
			"GET /api/search",
		);
	});
	it("lê o token da sessão do cookie, sem a assinatura", () => {
		expect(
			sessionToken("a=1; vacation5261.session_token=abc123.c2ln%3D; b=2"),
		).toBe("abc123");
		expect(sessionToken("__Secure-vacation.session_token=tok.sig")).toBe("tok");
		expect(sessionToken("outro=1")).toBeNull();
		expect(sessionToken(undefined)).toBeNull();
	});
});
