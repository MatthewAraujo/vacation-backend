import type { IncomingMessage } from "node:http";
import { isIP } from "node:net";

// Quantos proxies confiáveis ficam na frente da API (por exemplo, a Vercel e o
// balanceador da Railway). Cada um acrescenta o endereço de quem o chamou ao fim
// de X-Forwarded-For; só os últimos `hops` itens são confiáveis, o resto pode ter
// sido escrito pelo próprio cliente. Com 0, vale o endereço da conexão.
export function trustedHops(value = process.env.VACATION_TRUSTED_PROXIES) {
	if (value === undefined || value === "") return 0;
	const n = Number(value);
	if (!Number.isInteger(n) || n < 0 || n > 5)
		throw new Error("VACATION_TRUSTED_PROXIES deve ser um inteiro de 0 a 5");
	return n;
}

function normalize(address: string) {
	const ip = address.trim().replace(/^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/, "");
	return isIP(ip) ? ip : undefined;
}

export function clientIp(req: IncomingMessage, hops: number) {
	const socket = normalize(req.socket.remoteAddress ?? "") ?? "0.0.0.0";
	if (!hops) return socket;
	const header = req.headers["x-forwarded-for"];
	const forwarded = (Array.isArray(header) ? header.join(",") : (header ?? ""))
		.split(",")
		.map((x) => x.trim())
		.filter(Boolean);
	// [cliente?, ..., proxy 1, ..., proxy n] + conexão: o cliente é o item `hops`
	// posições antes da conexão. Faltando itens, fica o mais antigo disponível.
	const chain = [...forwarded, socket];
	const candidate = chain[Math.max(0, chain.length - 1 - hops)];
	return normalize(candidate) ?? socket;
}
