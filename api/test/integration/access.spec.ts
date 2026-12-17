// MAT-77 · Registro de acesso de 6 meses no banco do app.
import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startApplication } from "../../src/application";
import { IdentityService } from "../../src/identity/identity.service";
import { purgeAccessLog } from "../../src/identity/lifecycle";

describe.skipIf(!process.env.VACATION_SOCKET)("access log", () => {
	let app: Awaited<ReturnType<typeof startApplication>>;
	let base: string;
	let service: IdentityService;
	beforeAll(async () => {
		app = await startApplication(0);
		base = await app.getUrl();
		service = app.get(IdentityService);
	});
	afterAll(async () => {
		await app?.close();
	});
	const db = () => {
		const pool = service.database;
		if (!pool) throw Error("sem banco");
		return pool;
	};
	async function account() {
		const id = `acc${randomBytes(6).toString("hex")}`;
		const token = randomBytes(16).toString("hex");
		await db().query(
			`INSERT INTO vacation_auth."user"(id,name,email,"emailVerified") VALUES($1,$1,$1||'@example.invalid',true)`,
			[id],
		);
		await db().query(
			`INSERT INTO vacation_auth.session(id,"expiresAt",token,"updatedAt","userId") VALUES($1,now()+interval '1 day',$2,now(),$1)`,
			[id, token],
		);
		return { id, cookie: `vacation5261.session_token=${token}.assinatura` };
	}
	async function rows(where: string, values: unknown[]) {
		await service.access.flush();
		return (
			await db().query(
				`SELECT host(ip) AS ip, account_id, route FROM vacation_auth.access_log WHERE ${where} ORDER BY id`,
				values,
			)
		).rows;
	}

	it("registra IP, conta e rota sem a consulta, e não registra /health", async () => {
		const { id, cookie } = await account();
		const marker = randomBytes(4).toString("hex");
		await fetch(`${base}/api/places/x${marker}?q=segredo`, {
			headers: { cookie },
		});
		await fetch(`${base}/health?m=${marker}`);
		const found = await rows("route LIKE $1 OR route LIKE $2", [
			`%x${marker}%`,
			"GET /health%",
		]);
		expect(found).toEqual([
			{ ip: "127.0.0.1", account_id: id, route: `GET /api/places/x${marker}` },
		]);
	});

	it("sem sessão válida, a conta fica vazia", async () => {
		const marker = randomBytes(4).toString("hex");
		await fetch(`${base}/api/places/y${marker}`, {
			headers: { cookie: "vacation5261.session_token=inexistente.sig" },
		});
		expect(await rows("route LIKE $1", [`%y${marker}`])).toEqual([
			{
				ip: "127.0.0.1",
				account_id: null,
				route: `GET /api/places/y${marker}`,
			},
		]);
	});

	it("o registro continua depois que a conta é excluída", async () => {
		const { id, cookie } = await account();
		const marker = randomBytes(4).toString("hex");
		await fetch(`${base}/api/places/z${marker}`, { headers: { cookie } });
		await service.access.flush();
		await db().query(`DELETE FROM vacation_auth."user" WHERE id=$1`, [id]);
		expect(await rows("account_id=$1", [id])).toHaveLength(1);
	});

	it("apaga só o que passou de 6 meses", async () => {
		const marker = randomBytes(4).toString("hex");
		await db().query(
			`INSERT INTO vacation_auth.access_log(at,ip,route) VALUES
 (now()-interval '6 months'-interval '1 day','192.0.2.1',$1),
 (now()-interval '6 months'+interval '1 day','192.0.2.1',$2)`,
			[`GET /velho${marker}`, `GET /recente${marker}`],
		);
		await purgeAccessLog(db());
		expect(
			(
				await rows("route IN ($1,$2)", [
					`GET /velho${marker}`,
					`GET /recente${marker}`,
				])
			).map((r) => r.route),
		).toEqual([`GET /recente${marker}`]);
	});
});
