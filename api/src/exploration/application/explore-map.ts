import { type Bounds, Viewport } from "../../core/geo/viewport";
import type { MapReader } from "./map-reader";

export class ExploreMap {
	constructor(private readonly reader: MapReader) {}
	async execute({
		bounds,
		zoom,
		categoryId,
		year,
		few,
	}: {
		bounds: Bounds;
		zoom: number;
		categoryId?: string;
		year?: string;
		few?: boolean;
	}) {
		const viewport = new Viewport(bounds);
		if (!Number.isFinite(zoom) || zoom < 0)
			throw new RangeError("Invalid zoom");
		if (categoryId !== undefined && !categoryId.trim())
			throw new RangeError("Invalid category");
		const markers = await this.reader.readPublicMarkers({
			viewport,
			zoom,
			categoryId,
			year,
			few,
		});
		return { markers };
	}
}
