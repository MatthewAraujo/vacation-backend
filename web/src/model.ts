export type Point = { latitude: number; longitude: number };
export type Bounds = {
	west: number;
	east: number;
	north: number;
	south: number;
	zoom: number;
};
export type Credit = {
	license: string;
	origin: string;
	source: string;
	credit: string;
};
export type Photo = { url: string; alt: string };
export type Marker = Point & {
	kind: "community" | "archive" | "cluster";
	publicPostCount?: number;
	placeId?: string;
	archivePlaceCount?: number;
	cell?: string;
};
export type Card = Point & {
	placeId: string;
	name: string;
	context: string;
	cover: string;
	alt: string;
	kind: "community" | "archive";
	publicPostCount: number;
	attribution: Credit | null;
};
export type Result = Point & {
	name: string;
	id: string;
	context: string;
	kind: "city" | "country" | "neighborhood" | "place";
};
export type Summary = {
	id: string;
	title: string | null;
	username: string;
	experienceDate: string | null;
	publishedAt: string;
};
export type Place = Point & {
	id: string;
	name: string;
	context: string;
	categories: string[];
	origin?: "community" | "osm" | "archive";
	posts: (Summary & { cover: string; alt: string })[];
	archive: (Credit & Photo)[];
	nextOffset: number | null;
};
export type Post = Summary & {
	body: string | null;
	photos: Photo[];
	place: Pick<Place, "id" | "name" | "context"> &
		Point & { status?: "approved" | "pending" | "refused" };
};
export type Collection = { items: Card[]; nextOffset: number | null };
export async function request<T>(
	url: string,
	signal?: AbortSignal,
): Promise<T> {
	const res = await fetch("/api/" + url, { signal });
	if (!res.ok)
		throw new Error(
			res.status === 404
				? "Conteúdo indisponível."
				: "Não foi possível carregar os dados.",
		);
	return res.json();
}
export const categories: Record<string, string> = {
	nature: "Natureza",
	architecture: "Arquitetura",
	culture: "Arte e cultura",
	history: "História",
	beach: "Praias",
	cafes: "Cafés",
	food: "Gastronomia",
	sights: "Pontos turísticos",
	parks: "Parques",
	stays: "Hospedagem",
	trails: "Trilhas",
	hidden: "Lugares escondidos",
};
export function query(view: Bounds, category: string, cell?: string) {
	const q = new URLSearchParams();
	for (const [key, value] of Object.entries(view)) q.set(key, String(value));
	if (category) q.set("categoryId", category);
	if (cell) q.set("cell", cell);
	return q.toString();
}
