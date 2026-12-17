// Resposta do Overpass no formato de osm-fetch.cjs: área do município, depois seus elementos.
import type { OverpassElement } from "../../db/osm.cjs";

export default (
	overrides: { extra?: OverpassElement[]; without?: string[] } = {},
) => ({
	elements: (
		[
			{ type: "area", id: 3600001, tags: { name: "Rio de Janeiro" } },
			{
				type: "node",
				id: 1,
				lat: -22.9056,
				lon: -43.1766,
				tags: {
					name: "Confeitaria Colombo",
					historic: "building",
					"addr:suburb": "Centro",
				},
			},
			{
				type: "way",
				id: 2,
				center: { lat: -22.9711, lon: -43.1822 },
				tags: { name: "Praia de Copacabana", natural: "beach" },
			},
			{
				type: "node",
				id: 3,
				lat: -22.9519,
				lon: -43.2105,
				tags: { name: "Cristo Redentor", tourism: "attraction" },
			},
			{
				type: "node",
				id: 4,
				lat: -22.9,
				lon: -43.2,
				tags: { tourism: "museum" },
			},
			{
				type: "node",
				id: 5,
				lat: -22.9,
				lon: -43.2,
				tags: { name: "Padaria", shop: "bakery" },
			},
			{ type: "area", id: 3600002, tags: { name: "Niterói" } },
			{
				type: "node",
				id: 6,
				lat: -22.9077,
				lon: -43.1259,
				tags: {
					name: "Museu de Arte Contemporânea",
					"name:pt": "MAC Niterói",
					tourism: "museum",
				},
			},
			{
				type: "relation",
				id: 7,
				center: { lat: -22.95, lon: -43.07 },
				tags: { name: "Trilha do Costão", route: "hiking" },
			},
			{
				type: "node",
				id: 3,
				lat: -22.9519,
				lon: -43.2105,
				tags: { name: "Cristo Redentor", tourism: "attraction" },
			},
			...(overrides.extra ?? []),
		] as OverpassElement[]
	).filter((e) => !(overrides.without ?? []).includes(`${e.type}/${e.id}`)),
});
