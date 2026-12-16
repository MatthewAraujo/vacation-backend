import { Coordinates } from "./coordinates";

export interface Bounds {
	west: number;
	south: number;
	east: number;
	north: number;
}

export class Viewport {
	readonly southwest: Coordinates;
	readonly northeast: Coordinates;
	constructor({ west, south, east, north }: Bounds) {
		this.southwest = new Coordinates(south, west);
		this.northeast = new Coordinates(north, east);
		if (south >= north || west === east || (west === 180 && east === -180))
			throw new RangeError("Empty or inverted viewport");
	}

	get crossesAntimeridian() {
		return this.southwest.longitude > this.northeast.longitude;
	}

	contains(point: Coordinates) {
		const { latitude, longitude } = point;
		if (
			latitude < this.southwest.latitude ||
			latitude > this.northeast.latitude
		)
			return false;
		const west = this.southwest.longitude;
		const east = this.northeast.longitude;
		// Both signs of 180 denote the same meridian.
		if (Math.abs(longitude) === 180)
			return this.crossesAntimeridian || west === -180 || east === 180;
		return this.crossesAntimeridian
			? longitude >= west || longitude <= east
			: longitude >= west && longitude <= east;
	}
}
