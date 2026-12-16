import {
	BadRequestException,
	Controller,
	Get,
	Header,
	Inject,
	NotFoundException,
	Param,
	Query,
} from "@nestjs/common";
import { Viewport } from "../core/geo/viewport";
import { ExploreMap } from "./application/explore-map";
import { PublicReader } from "./infra/public-reader";
import type { Sort } from "./infra/spatial";

type Params = Record<string, unknown>;
function text(value: unknown) {
	if (
		typeof value !== "string" ||
		!value.trim() ||
		value.length > 256 ||
		value.includes("\0")
	)
		throw new BadRequestException();
	return value.trim();
}
function numberParam(value: unknown) {
	const str = text(value);
	if (
		!/^-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(str) ||
		!Number.isFinite(Number(str))
	)
		throw new BadRequestException();
	return Number(str);
}
function page(q: Params): [number, number] {
	const limit = q.limit === undefined ? 20 : numberParam(q.limit);
	const offset = q.offset === undefined ? 0 : numberParam(q.offset);
	if (
		!Number.isInteger(limit) ||
		limit < 1 ||
		limit > 100 ||
		!Number.isSafeInteger(offset) ||
		offset < 0 ||
		offset > Number.MAX_SAFE_INTEGER - 100
	)
		throw new BadRequestException();
	return [limit, offset];
}
function spatialParams(q: Params) {
	const bounds = {
		west: numberParam(q.west),
		east: numberParam(q.east),
		south: numberParam(q.south),
		north: numberParam(q.north),
	};
	const zoom = numberParam(q.zoom);
	const categoryId =
		q.categoryId === undefined ? undefined : text(q.categoryId);
	if (zoom < 0) throw new BadRequestException();
	const year = q.year === undefined ? undefined : text(q.year);
	if (year !== undefined && !/^\d{4}$/.test(year))
		throw new BadRequestException();
	if (q.few !== undefined && q.few !== "true") throw new BadRequestException();
	const few = q.few === "true";
	try {
		return {
			viewport: new Viewport(bounds),
			bounds,
			zoom,
			categoryId,
			year,
			few,
		};
	} catch {
		throw new BadRequestException("Invalid bounds");
	}
}

function sortParam(q: Params): Sort {
	if (q.sort === undefined) return "recent";
	if (q.sort !== "recent" && q.sort !== "saved")
		throw new BadRequestException();
	return q.sort;
}
function cellParam(q: Params) {
	const cell = q.cell === undefined ? undefined : text(q.cell);
	if (cell && !/^\d+:\d+$/.test(cell)) throw new BadRequestException();
	return cell;
}

@Controller()
export class PublicController {
	constructor(@Inject(PublicReader) private readonly reader: PublicReader) {}
	@Get("exploration/map")
	map(@Query() q: Params) {
		return new ExploreMap(this.reader).execute(spatialParams(q));
	}
	@Get("exploration/gallery")
	gallery(@Query() q: Params) {
		return this.reader.gallery(spatialParams(q), cellParam(q), ...page(q));
	}
	// Registros da área para a lista ao lado do mapa, com os filtros do mapa.
	@Get("exploration/feed")
	feed(@Query() q: Params) {
		return this.reader.feed(
			spatialParams(q),
			cellParam(q),
			sortParam(q),
			...page(q),
		);
	}
	@Get("search")
	search(@Query() q: Params) {
		return this.reader.search(text(q.q));
	}
	@Get("data/places.geojson")
	@Header("Content-Type", "application/geo+json; charset=utf-8")
	@Header("Content-Disposition", 'attachment; filename="lugares.geojson"')
	@Header("Cache-Control", "public, max-age=3600")
	async openPlaces() {
		return this.reader.openPlaces();
	}

	@Get("places/:id")
	@Header("Cache-Control", "no-cache")
	async place(@Param("id") id: string, @Query() q: Params) {
		const place = await this.reader.place(text(id), ...page(q), sortParam(q));
		if (!place) throw new NotFoundException();
		return place;
	}
	@Get("posts/:id")
	@Header("Cache-Control", "no-cache")
	async post(@Param("id") id: string) {
		const post = await this.reader.post(text(id));
		if (!post) throw new NotFoundException();
		return post;
	}
}
