import type { Viewport } from "../../core/geo/viewport";

type Position = { latitude: number; longitude: number };

export type Marker = Position &
	(
		| { kind: "community"; placeId: string; publicPostCount: number }
		| { kind: "archive"; placeId: string }
		| {
				kind: "cluster";
				cell: string;
				publicPostCount: number;
				archivePlaceCount: number;
		  }
	);

export interface MapQuery {
	viewport: Viewport;
	zoom: number;
	categoryId?: string;
	// Ano da experiência (AAAA): só publicações daquele ano; acervo sai.
	year?: string;
	// Só lugares com até 3 registros (publicações, ou fotos de acervo sem publicação).
	few?: boolean;
}

export abstract class MapReader {
	// Filter visibility, bounds and category before aggregation.
	abstract readPublicMarkers(query: MapQuery): Promise<readonly Marker[]>;
}
