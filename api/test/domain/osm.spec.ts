import { describe, expect, it } from "vitest";
import { category, MUNICIPALITIES, parse, query } from "../../db/osm.cjs";
import overpass from "../fixtures/overpass";

describe("Importação do OpenStreetMap", () => {
	it("classifica só pontos de visita nas categorias do app", () => {
		expect(category({ natural: "beach" })).toBe("beach");
		expect(category({ waterway: "waterfall" })).toBe("nature");
		expect(category({ route: "hiking" })).toBe("trails");
		expect(category({ leisure: "park" })).toBe("parks");
		expect(category({ tourism: "museum" })).toBe("culture");
		expect(category({ amenity: "place_of_worship", heritage: "2" })).toBe(
			"history",
		);
		expect(category({ tourism: "viewpoint" })).toBe("sights");
		expect(category({ amenity: "place_of_worship" })).toBeNull();
		expect(category({ amenity: "restaurant" })).toBeNull();
		expect(category({ tourism: "hotel" })).toBeNull();
	});

	it("lê a resposta com município, centro de vias e sem repetir", () => {
		const rows = parse(overpass());
		expect(rows.map((r) => r.osmId)).toEqual([
			"node/1",
			"way/2",
			"node/3",
			"node/6",
			"relation/7",
		]);
		expect(rows[0]).toMatchObject({
			context: "Centro, Rio de Janeiro",
			category: "history",
		});
		expect(rows[1]).toMatchObject({
			context: "Rio de Janeiro, RJ",
			lat: -22.9711,
			lon: -43.1822,
		});
		expect(rows[3]).toMatchObject({
			name: "MAC Niterói",
			context: "Niterói, RJ",
		});
	});

	it("consulta os 22 municípios da região metropolitana", () => {
		expect(MUNICIPALITIES).toHaveLength(22);
		for (const m of MUNICIPALITIES) expect(query()).toContain(m);
		expect(query()).not.toMatch(/restaurant|hotel|cafe/);
	});
});
