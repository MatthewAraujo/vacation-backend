// Etapa 8: só entram fotos de domínio público, CC0, CC BY e CC BY-SA, sempre com autor;
// nenhum arquivo do projeto cria perfil fictício.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
	assign,
	choose,
	credit,
	type Info,
	inArea,
	license,
	summary,
} from "../../db/commons.cjs";

const meta = (short: string, artist = "Fulana") => ({
	LicenseShortName: { value: short },
	Artist: { value: artist },
});

describe("acervo do Commons", () => {
	it("aceita só as licenças decididas", () => {
		expect(license(meta("CC BY-SA 4.0"))).toBe("CC BY-SA 4.0");
		expect(license(meta("CC BY 2.0"))).toBe("CC BY 2.0");
		expect(license(meta("cc-by-sa-3.0-br"))).toBe("CC BY-SA 3.0");
		expect(license(meta("CC0"))).toBe("CC0 1.0");
		expect(license(meta("Public domain"))).toBe("Domínio público");
		for (const no of [
			"CC BY-NC-SA 4.0",
			"CC BY-ND 2.0",
			"CC BY-NC 2.0",
			"GFDL",
			"Copyrighted free use",
			"",
		])
			expect(license(meta(no)), no).toBeNull();
		expect(license(undefined)).toBeNull();
	});

	it("tira o HTML do autor e recusa foto sem autor", () => {
		expect(
			credit(
				meta(
					"CC BY 4.0",
					'<a href="//commons.wikimedia.org/wiki/User:X">Maria&nbsp;da Silva</a> &amp; João',
				),
			),
		).toBe("Maria da Silva & João");
		expect(credit(meta("CC BY 4.0", "<span> </span>"))).toBeNull();
	});

	it("escolhe até 3 fotos JPEG aceitas, a principal primeiro", () => {
		const ok = (extra: Partial<Info> = {}): Info => ({
			mime: "image/jpeg",
			width: 4000,
			thumburl: "https://upload.wikimedia.org/x.jpg",
			descriptionurl: "https://commons.wikimedia.org/wiki/File:x.jpg",
			extmetadata: meta("CC BY-SA 4.0"),
			...extra,
		});
		const info = new Map<string, Info>([
			["File:Principal.jpg", ok()],
			["File:Pequena.jpg", ok({ width: 300 })],
			["File:NC.jpg", ok({ extmetadata: meta("CC BY-NC 4.0") })],
			["File:Sem autor.jpg", ok({ extmetadata: meta("CC BY 4.0", "") })],
			["File:A.jpg", ok()],
			["File:B.jpg", ok()],
			["File:C.jpg", ok()],
		]);
		const chosen = choose(
			[
				"File:Principal.jpg",
				"File:Pequena.jpg",
				"File:NC.jpg",
				"File:Sem autor.jpg",
				"File:Principal.jpg",
				"File:A.jpg",
				"File:B.jpg",
				"File:C.jpg",
			],
			info,
		);
		expect(chosen.map((c) => c.title)).toEqual([
			"File:Principal.jpg",
			"File:A.jpg",
			"File:B.jpg",
		]);
		expect(chosen[0]).toMatchObject({
			credit: "Fulana",
			license: "CC BY-SA 4.0",
			origin: "https://commons.wikimedia.org/wiki/File:x.jpg",
		});
		expect(chosen[0].file).toMatch(/^[0-9a-f]{20}\.jpg$/);
	});

	it("usa o primeiro parágrafo da Wikipédia", () => {
		expect(
			summary(
				"Curto.\n\nO Museu do Amanhã é um museu de ciências no Rio de Janeiro.\nSegundo parágrafo.",
			),
		).toBe("O Museu do Amanhã é um museu de ciências no Rio de Janeiro.");
		expect(summary("")).toBeNull();
		const long = `${"Frase longa sobre o lugar. ".repeat(80)}`;
		const cut = summary(long) ?? "";
		expect(cut.length).toBeLessThanOrEqual(1500);
		expect(cut.endsWith(".")).toBe(true);
	});

	it("lê os bairros e os lugares da resposta do Overpass", () => {
		const { ids, neighborhoods } = inArea({
			elements: [
				{ type: "area", tags: { name: "Urca" } },
				{ type: "node", id: 1 },
				{ type: "way", id: 2 },
				{ type: "area", tags: { name: "Centro" } },
			],
		});
		expect(neighborhoods).toEqual(["Centro", "Urca"]);
		expect([...ids]).toEqual(["node/1", "way/2"]);
	});

	it("cada foto fica em um lugar só", () => {
		const ok: Info = {
			mime: "image/jpeg",
			width: 4000,
			thumburl: "https://upload.wikimedia.org/x.jpg",
			descriptionurl: "https://commons.wikimedia.org/wiki/File:x.jpg",
			extmetadata: meta("CC BY-SA 4.0"),
		};
		const info = new Map<string, Info>(
			[
				"File:Museu.jpg",
				"File:Fachada.jpg",
				"File:Cristo.jpg",
				"File:Bonde.jpg",
			].map((t) => [t, ok]),
		);
		const titles = (r: Map<string, { title: string }[]>, id: string) =>
			r.get(id)?.map((p) => p.title);
		const result = assign(
			[
				// Mesmo item do Wikidata duplicado no OSM: só o primeiro fica com as fotos.
				{
					osmId: "node/1",
					main: "File:Museu.jpg",
					titles: ["File:Museu.jpg", "File:Fachada.jpg"],
				},
				{
					osmId: "way/1",
					main: "File:Museu.jpg",
					titles: ["File:Museu.jpg", "File:Fachada.jpg"],
				},
				// A categoria do bondinho traz a foto principal do Cristo, que fica com o Cristo.
				{
					osmId: "node/2",
					main: null,
					titles: ["File:Cristo.jpg", "File:Bonde.jpg"],
				},
				{
					osmId: "node/3",
					main: "File:Cristo.jpg",
					titles: ["File:Cristo.jpg"],
				},
			],
			info,
		);
		expect(titles(result, "node/1")).toEqual([
			"File:Museu.jpg",
			"File:Fachada.jpg",
		]);
		expect(titles(result, "way/1")).toEqual([]);
		expect(titles(result, "node/2")).toEqual(["File:Bonde.jpg"]);
		expect(titles(result, "node/3")).toEqual(["File:Cristo.jpg"]);
	});

	it("nenhum arquivo de banco fora da semente de teste cria perfil", () => {
		const db = join(__dirname, "../../db");
		const files = [
			...readdirSync(db).filter(
				(f) => /\.(cjs|sql)$/.test(f) && f !== "seed.sql",
			),
			...readdirSync(join(db, "migrations")).map((f) => `migrations/${f}`),
		];
		for (const f of files)
			expect(readFileSync(join(db, f), "utf8"), f).not.toMatch(
				// Só o gatilho do cadastro real cria perfil, a partir da conta nova (NEW).
				/INSERT\s+INTO\s+(vacation\.)?profile_public(?![^;]*VALUES\s*\(\s*NEW\.)/i,
			);
	});
});
