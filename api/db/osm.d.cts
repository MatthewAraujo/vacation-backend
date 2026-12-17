import type { ClientBase } from "pg";
export type OsmPlace = {
	osmId: string;
	name: string;
	context: string;
	lat: number;
	lon: number;
	category: string;
	wikidata: string | null;
};
export type OverpassElement = {
	type: string;
	id: number;
	lat?: number;
	lon?: number;
	center?: { lat: number; lon: number };
	tags?: Record<string, string>;
};
export declare const MUNICIPALITIES: string[];
export declare function category(tags: Record<string, string>): string | null;
export declare function query(): string;
export declare function parse(data: {
	elements?: OverpassElement[];
}): OsmPlace[];
export declare function importPlaces(
	client: ClientBase,
	rows: OsmPlace[],
	options?: { force?: boolean },
): Promise<{
	received: number;
	inserted: number;
	updated: number;
	removed: number;
}>;
