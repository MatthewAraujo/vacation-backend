import type { ClientBase } from "pg";

type Meta = Record<string, { value: string } | undefined>;
export type Info = {
	mime: string;
	width: number;
	thumburl?: string;
	descriptionurl: string;
	extmetadata: Meta;
};
export type ArchivePhoto = {
	title: string;
	file: string;
	thumb: string;
	origin: string;
	credit: string;
	license: string;
};
export type Manifest = {
	places: {
		osmId: string;
		photos: Omit<ArchivePhoto, "thumb">[];
		wiki: { title: string; extract: string; url: string } | null;
	}[];
};
export declare const NEIGHBORHOODS: string[];
export declare const PHOTOS_PER_PLACE: number;
export declare const WIDTH: number;
export declare function areaQuery(): string;
export declare function inArea(data: {
	elements?: { type: string; id?: number; tags?: Record<string, string> }[];
}): { ids: Set<string>; neighborhoods: string[] };
export declare function license(meta: Meta | undefined): string | null;
export declare function credit(meta: Meta | undefined): string | null;
export declare function choose(
	candidates: string[],
	info: Map<string, Info>,
): ArchivePhoto[];
export declare function assign(
	places: { osmId: string; main: string | null; titles: string[] }[],
	info: Map<string, Info>,
): Map<string, ArchivePhoto[]>;
export declare function summary(extract: string | undefined): string | null;
export declare function importArchive(
	client: ClientBase,
	manifest: Manifest,
	dir: string,
	sharp: unknown,
): Promise<{ photos: number; wikis: number; missing: number; removed: number }>;
