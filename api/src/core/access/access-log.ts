import type { IncomingMessage, ServerResponse } from "node:http";
import type { Pool } from "pg";
import { clientIp } from "./client-ip";

type Entry = { at: Date; ip: string; token: string | null; route: string };

// Token da sessão a partir do cookie do Better Auth (<prefixo>.session_token=<token>.<assinatura>).
// Serve só para achar a conta na tabela de sessões; sem sessão válida, a conta fica vazia.
export function sessionToken(cookie: string | undefined) {
	for (const part of (cookie ?? "").split(";")) {
		const [name, ...rest] = part.trim().split("=");
		if (!name?.endsWith(".session_token")) continue;
		try {
			const token = decodeURIComponent(rest.join("=")).split(".")[0];
			if (token) return token;
		} catch {}
	}
	return null;
}

export function route(req: IncomingMessage) {
	const path = (req.url ?? "/").split(/[?#]/)[0] || "/";
	return `${req.method ?? "GET"} ${path}`.slice(0, 300);
}

// Guarda os acessos em lotes, para não ocupar uma conexão do banco por pedido.
export class AccessLog {
	private pending: Entry[] = [];
	private timer?: NodeJS.Timeout;
	private flushing = Promise.resolve();

	constructor(
		private readonly pool: () => Pool | undefined,
		private readonly hops: number,
		private readonly delay = 2000,
	) {}

	middleware() {
		return (req: IncomingMessage, res: ServerResponse, next: () => void) => {
			if (!/^\/health(?:[/?]|$)/.test(req.url ?? "")) {
				const entry: Entry = {
					at: new Date(),
					ip: clientIp(req, this.hops),
					token: sessionToken(req.headers.cookie),
					route: route(req),
				};
				res.once("finish", () => this.add(entry));
			}
			next();
		};
	}

	add(entry: Entry) {
		this.pending.push(entry);
		// Limite de memória se o banco ficar fora do ar por muito tempo.
		if (this.pending.length > 50000) this.pending.splice(0, 10000);
		this.timer ??= setTimeout(() => void this.flush(), this.delay);
	}

	flush() {
		clearTimeout(this.timer);
		this.timer = undefined;
		this.flushing = this.flushing.then(() => this.write());
		return this.flushing;
	}

	private async write() {
		const db = this.pool();
		const batch = this.pending.splice(0, 5000);
		if (!batch.length) return;
		if (!db) return;
		try {
			await db.query(
				`INSERT INTO vacation_auth.access_log(at, ip, account_id, route)
SELECT e.at, e.ip::inet, s."userId", e.route
FROM unnest($1::timestamptz[], $2::text[], $3::text[], $4::text[]) AS e(at, ip, token, route)
LEFT JOIN vacation_auth.session s ON s.token = e.token AND s."expiresAt" > e.at`,
				[
					batch.map((e) => e.at),
					batch.map((e) => e.ip),
					batch.map((e) => e.token),
					batch.map((e) => e.route),
				],
			);
		} catch {
			// Devolve o lote para a próxima tentativa.
			this.pending.unshift(...batch);
			console.error(
				"Registro de acesso indisponível. Nova tentativa em breve.",
			);
		}
		if (this.pending.length)
			this.timer ??= setTimeout(() => void this.flush(), this.delay);
	}
}
