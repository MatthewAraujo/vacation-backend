import { describe, expect, it, vi } from "vitest";
import { Coordinates } from "../../src/core/geo/coordinates";
import { Viewport } from "../../src/core/geo/viewport";
import { ExploreMap } from "../../src/exploration/application/explore-map";
import type {
	MapReader,
	Marker,
} from "../../src/exploration/application/map-reader";
import {
	CELL_PX,
	MARKER_LIMIT,
	spatial,
} from "../../src/exploration/infra/spatial";

const bounds = { west: -180, south: -90, east: 180, north: 90 };
describe("Viewport", () => {
	it.each([
		[91, 0],
		[-91, 0],
		[0, 181],
		[0, -181],
		[NaN, 0],
		[0, Infinity],
	])("rejects invalid coordinates %s, %s", (lat, lon) => {
		expect(() => new Coordinates(lat, lon)).toThrow(RangeError);
	});
	it("includes the edges of the full world", () => {
		const world = new Viewport(bounds);
		expect(world.contains(new Coordinates(-90, -180))).toBe(true);
		expect(world.contains(new Coordinates(90, 180))).toBe(true);
	});
	it("covers both sides of the antimeridian without including Greenwich", () => {
		const view = new Viewport({ ...bounds, west: 170, east: -170, north: 20 });
		const points = [179, -179, 0, 170, -170].map(
			(lon) => new Coordinates(0, lon),
		);
		expect(
			points.filter((p) => view.contains(p)).map((p) => p.longitude),
		).toEqual([179, -179, 170, -170]);
		expect(view.contains(new Coordinates(21, 179))).toBe(false);
	});
	it("treats the two representations of the date line equally", () => {
		const view = new Viewport({ ...bounds, west: 175 });
		for (const lon of [-180, 180])
			expect(view.contains(new Coordinates(0, lon))).toBe(true);
	});
	it.each([
		{ west: 180 },
		{ west: 180, east: -180 },
		{ north: -90 },
		{ north: 0, south: 10 },
	])("rejects invalid bounds %j", (patch) => {
		expect(() => new Viewport({ ...bounds, ...patch })).toThrow(RangeError);
	});
});
describe("ExploreMap", () => {
	it("forwards the viewport and preserves separate units in mixed clusters", async () => {
		const markers: Marker[] = [
			{
				kind: "cluster",
				cell: "0:0",
				latitude: 0,
				longitude: 180,
				publicPostCount: 3,
				archivePlaceCount: 2,
			},
		];
		const readPublicMarkers = vi
			.fn<MapReader["readPublicMarkers"]>()
			.mockResolvedValue(markers);
		const input = {
			bounds: { ...bounds, west: 170, east: -170 },
			zoom: 3.5,
			categoryId: "nature",
		};
		expect(await new ExploreMap({ readPublicMarkers }).execute(input)).toEqual({
			markers,
		});
		expect(readPublicMarkers).toHaveBeenCalledWith({
			viewport: new Viewport(input.bounds),
			zoom: 3.5,
			categoryId: "nature",
		});
	});
	it.each([
		{ zoom: -1 },
		{ zoom: NaN },
		{ categoryId: " " },
		{ bounds: { ...bounds, north: 91 } },
	])("rejects invalid query before reading %j", async (patch) => {
		const readPublicMarkers = vi.fn<MapReader["readPublicMarkers"]>();
		await expect(
			new ExploreMap({ readPublicMarkers }).execute({
				bounds,
				zoom: 0,
				...patch,
			}),
		).rejects.toThrow(RangeError);
		expect(readPublicMarkers).not.toHaveBeenCalled();
	});
});

describe("Célula de agrupamento", () => {
	it("mede 60 px em tiles de 256 px em qualquer zoom", () => {
		expect([CELL_PX, MARKER_LIMIT]).toEqual([60, 60]);
		for (const zoom of [0, 5, 10, 16]) {
			const { args } = spatial({ viewport: new Viewport(bounds), zoom });
			const degreesPerPixel = 360 / 256 / 2 ** zoom;
			expect((args[5] as number) / degreesPerPixel).toBeCloseTo(60, 9);
		}
	});
});
