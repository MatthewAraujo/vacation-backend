import { expect, it } from "vitest";
import { publicSearch, searchKey } from "../../src/places/search";

it("matches composed and decomposed accents and keeps international names", () => {
	expect(searchKey("  SÃO   Paulo ")).toBe("sao paulo");
	expect(searchKey("Prac\u0327a da Se\u0301")).toBe("praca da se");
	expect(searchKey("Café")).toBe("cafe");
	expect(searchKey("東京")).toBe("東京");
});
it("passes distinct literal words separately from the search SQL", () => {
	const { sql, args } = publicSearch("  CAFÉ  rio café 100%_ ");
	expect(args[3]).toEqual(["cafe", "rio", "100%_"]);
	expect(sql).not.toContain("100%_");
});
