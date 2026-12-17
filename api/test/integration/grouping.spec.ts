// Especificação 0.2: até 60 lugares na região, cada lugar volta como marcador.
// Mais de 60: os lugares voltam agrupados em células de 60 px, com a contagem de cada uma.
import { Client } from "pg";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { startApplication } from "../../src/application";

const socket = process.env.VACATION_SOCKET;
// Área isolada, sem dados da semente nem de outros testes.
const area = "west=99&east=101&south=9&north=11";

type Marker = {
	kind: "community" | "archive" | "cluster";
	cell?: string;
	placeId?: string;
	archivePlaceCount?: number;
};

describe.skipIf(!socket)("Agrupamento a partir de 60 lugares", () => {
	const db = new Client({
		host: socket,
		database: "vacation_test",
		user: "postgres",
	});
	let app: Awaited<ReturnType<typeof startApplication>>;
	let base: string;

	async function cleanup() {
		await db.query(`DELETE FROM vacation.archive_item WHERE place_id LIKE 'grp%';
 DELETE FROM vacation.place_category WHERE place_id LIKE 'grp%';
 DELETE FROM vacation.place WHERE id LIKE 'grp%';`);
	}
	// Lugares de acervo numa grade de 0,05°, todos dentro da área.
	async function places(from: number, to: number) {
		await db.query(
			`INSERT INTO vacation.place SELECT 'grp'||i,'Grupo '||i,'Teste',
 ST_Point(100+(i%10)*0.05,10+(i/10)*0.05,4326),true FROM generate_series($1::int,$2::int) i;
 `
				.replace(/\$1::int/, String(from))
				.replace(/\$2::int/, String(to)),
		);
		await db.query(
			`INSERT INTO vacation.archive_item SELECT id||'a',id,'Acervo sintético',id||'a','Teste',
 'https://example.invalid/source','Apenas teste','https://example.invalid/'||id||'.jpg','Exemplo',true
 FROM vacation.place WHERE id LIKE 'grp%' AND id NOT IN (SELECT place_id FROM vacation.archive_item)`,
		);
	}
	async function markers(zoom: number, extra = ""): Promise<Marker[]> {
		const response = await fetch(
			`${base}/exploration/map?${area}&zoom=${zoom}${extra}`,
		);
		expect(response.status).toBe(200);
		return (await response.json()).markers;
	}

	beforeAll(async () => {
		if (!socket?.match(/^\/tmp\/vacation-\w+\/socket$/))
			throw Error("Use disposable database");
		await db.connect();
		await cleanup();
		app = await startApplication(0);
		base = await app.getUrl();
	});
	afterEach(cleanup);
	afterAll(async () => {
		await app?.close();
		await cleanup();
		await db.end();
	});

	it("60 lugares voltam um a um, mesmo no zoom mais afastado", async () => {
		await places(0, 59);
		const result = await markers(2);
		expect(result).toHaveLength(60);
		expect(result.every((m) => m.kind === "archive" && m.placeId)).toBe(true);
	});

	it("o 61º lugar agrupa em células, sem mudar o total", async () => {
		await places(0, 60);
		const result = await markers(2);
		expect(result.length).toBeLessThan(61);
		expect(result.some((m) => m.kind === "cluster")).toBe(true);
		expect(
			result.reduce(
				(n, m) =>
					n +
					(m.kind === "cluster"
						? (m.archivePlaceCount ?? 0)
						: Number(m.kind === "archive")),
				0,
			),
		).toBe(61);
	});

	it("a lista de um grupo traz exatamente os lugares contados nele", async () => {
		await places(0, 60);
		const result = await markers(8);
		const clusters = result.filter((m) => m.kind === "cluster");
		expect(clusters.length).toBeGreaterThan(0);
		for (const cluster of clusters) {
			const response = await fetch(
				`${base}/exploration/gallery?${area}&zoom=8&limit=100&cell=${cluster.cell}`,
			);
			const { items } = await response.json();
			expect(items).toHaveLength(cluster.archivePlaceCount ?? 0);
		}
	});

	it("lugares ocultos e filtrados não contam para o limite", async () => {
		await places(0, 60);
		await db.query("UPDATE vacation.place SET visible=false WHERE id='grp60'");
		expect((await markers(2)).every((m) => m.kind !== "cluster")).toBe(true);
		await db.query("UPDATE vacation.place SET visible=true WHERE id='grp60'");
		await db.query(
			"INSERT INTO vacation.place_category SELECT id,'nature' FROM vacation.place WHERE id LIKE 'grp_'",
		);
		const filtered = await markers(2, "&categoryId=nature");
		expect(filtered).toHaveLength(10);
		expect(filtered.every((m) => m.kind === "archive")).toBe(true);
	});
});
