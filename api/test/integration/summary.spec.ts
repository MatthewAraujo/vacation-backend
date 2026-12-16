// Migração 006: o resumo por lugar acompanha cada mudança na mesma transação.
// Decisão de 16/12/2026: o mapa reflete a mudança na hora, sem atraso.
import { Client } from "pg";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { startApplication } from "../../src/application";

const socket = process.env.VACATION_SOCKET;
// Área isolada, longe dos dados da semente e dos outros testes.
const area = "west=59&east=61&south=59&north=61&zoom=18";

describe.skipIf(!socket)("Resumo do mapa na hora", () => {
	const db = new Client({
		host: socket,
		database: "vacation_test",
		user: "postgres",
	});
	let app: Awaited<ReturnType<typeof startApplication>>;
	let base: string;

	async function cleanup() {
		await db.query(`DELETE FROM vacation.media WHERE post_id LIKE 'sum%';
 DELETE FROM vacation.post WHERE id LIKE 'sum%';
 DELETE FROM vacation.place WHERE id LIKE 'sum%';
 DELETE FROM vacation.profile_public WHERE id='sumuser';
 DELETE FROM vacation_auth."user" WHERE id='sumuser';`);
	}

	async function post(id: string, place: string, author: string, at: string) {
		await db.query(
			`INSERT INTO vacation.post VALUES ($1,$2,$3,null,null,null,$4,true);
 INSERT INTO vacation.media VALUES ($1,1,'https://example.invalid/'||$1||'.jpg','Foto de teste')`.replace(
				/\$(\d)/g,
				(_, n) => `'${[id, place, author, at][Number(n) - 1]}'`,
			),
		);
	}

	beforeAll(async () => {
		if (!socket?.match(/^\/tmp\/vacation-\w+\/socket$/))
			throw Error("Use disposable database");
		await db.connect();
		app = await startApplication(0);
		base = await app.getUrl();
	});
	afterEach(async () => {
		// O resumo inteiro continua igual ao cálculo direto de public_post.
		const { rows } =
			await db.query(`SELECT a.place_id,a.n,b.n AS summary,a.cover,b.cover AS summary_cover
 FROM (SELECT DISTINCT ON (place_id) place_id,count(*) OVER (PARTITION BY place_id)::int n,cover
  FROM vacation.public_post ORDER BY place_id,published_at DESC,id) a
 FULL JOIN (SELECT s.place_id,s.posts n,s.cover FROM vacation.place_summary s
  JOIN vacation.place l ON l.id=s.place_id AND l.visible) b USING (place_id)
 WHERE a.n IS DISTINCT FROM b.n OR a.cover IS DISTINCT FROM b.cover`);
		expect(rows).toEqual([]);
		await cleanup();
	});
	afterAll(async () => {
		await app?.close();
		await cleanup();
		await db.end();
	});

	async function onMap() {
		const response = await fetch(`${base}/exploration/map?${area}`);
		expect(response.status).toBe(200);
		const { markers } = await response.json();
		return Object.fromEntries(
			markers.map((m: { placeId: string; publicPostCount?: number }) => [
				m.placeId,
				m.publicPostCount ?? 0,
			]),
		);
	}
	async function covers() {
		const response = await fetch(`${base}/exploration/gallery?${area}`);
		const { items } = await response.json();
		return Object.fromEntries(
			items.map((i: { placeId: string; cover: string }) => [
				i.placeId,
				i.cover,
			]),
		);
	}

	async function places() {
		await db.query(`INSERT INTO vacation.place VALUES
 ('sum1','Resumo 1','Teste',ST_Point(60,60,4326),true),
 ('sum2','Resumo 2','Teste',ST_Point(60.5,60.5,4326),true)`);
	}

	it("publicar, ocultar e apagar mudam a contagem na hora", async () => {
		await places();
		await post("sumA", "sum1", "a", "2026-12-01T12:00Z");
		await post("sumB", "sum1", "b", "2026-12-02T12:00Z");
		expect(await onMap()).toEqual({ sum1: 2 });
		await db.query("UPDATE vacation.post SET visible=false WHERE id='sumA'");
		expect(await onMap()).toEqual({ sum1: 1 });
		await db.query("DELETE FROM vacation.media WHERE post_id='sumB'");
		expect(await onMap()).toEqual({});
		await db.query("UPDATE vacation.post SET visible=true WHERE id='sumA'");
		expect(await onMap()).toEqual({ sum1: 1 });
	});

	it("a capa acompanha a publicação mais recente e a ordem das fotos", async () => {
		await places();
		await post("sumA", "sum1", "a", "2026-12-01T12:00Z");
		expect((await covers()).sum1).toBe("https://example.invalid/sumA.jpg");
		await post("sumB", "sum1", "b", "2026-12-02T12:00Z");
		expect((await covers()).sum1).toBe("https://example.invalid/sumB.jpg");
		await db.query(`INSERT INTO vacation.media VALUES ('sumB',2,'https://example.invalid/sumB2.jpg','Outra');
 UPDATE vacation.media SET position=3 WHERE post_id='sumB' AND position=1;
 UPDATE vacation.media SET position=1 WHERE post_id='sumB' AND position=2;`);
		expect((await covers()).sum1).toBe("https://example.invalid/sumB2.jpg");
	});

	it("mover a publicação atualiza os dois lugares", async () => {
		await places();
		await post("sumA", "sum1", "a", "2026-12-01T12:00Z");
		await post("sumB", "sum1", "b", "2026-12-02T12:00Z");
		await db.query("UPDATE vacation.post SET place_id='sum2' WHERE id='sumB'");
		expect(await onMap()).toEqual({ sum1: 1, sum2: 1 });
	});

	it("pedir e cancelar a exclusão da conta tira e devolve as publicações", async () => {
		await places();
		await db.query(`INSERT INTO vacation_auth."user"(id,name,email,"emailVerified",terms_version)
 VALUES ('sumuser','sum_user','sum@example.invalid',true,'teste')`);
		await post("sumA", "sum1", "sumuser", "2026-12-01T12:00Z");
		await post("sumB", "sum1", "a", "2026-12-02T12:00Z");
		expect(await onMap()).toEqual({ sum1: 2 });
		await db.query(
			`UPDATE vacation_auth."user" SET deletion_at=now() WHERE id='sumuser'`,
		);
		expect(await onMap()).toEqual({ sum1: 1 });
		expect((await covers()).sum1).toBe("https://example.invalid/sumB.jpg");
		await db.query(
			`UPDATE vacation_auth."user" SET deletion_at=null WHERE id='sumuser'`,
		);
		expect(await onMap()).toEqual({ sum1: 2 });
	});

	it("duas publicações simultâneas no mesmo lugar contam as duas", async () => {
		await places();
		const other = new Client({
			host: socket,
			database: "vacation_test",
			user: "postgres",
		});
		await other.connect();
		try {
			await db.query("BEGIN");
			await other.query("BEGIN");
			await db.query(`INSERT INTO vacation.post VALUES ('sumA','sum1','a',null,null,null,'2026-12-01T12:00Z',true);
 INSERT INTO vacation.media VALUES ('sumA',1,'https://example.invalid/sumA.jpg','Foto')`);
			// A segunda transação espera a trava do lugar até a primeira confirmar.
			const second =
				other.query(`INSERT INTO vacation.post VALUES ('sumB','sum1','b',null,null,null,'2026-12-02T12:00Z',true);
 INSERT INTO vacation.media VALUES ('sumB',1,'https://example.invalid/sumB.jpg','Foto')`);
			await new Promise((resolve) => setTimeout(resolve, 200));
			await db.query("COMMIT");
			await second;
			await other.query("COMMIT");
		} finally {
			await other.end();
		}
		expect(await onMap()).toEqual({ sum1: 2 });
	});
});
