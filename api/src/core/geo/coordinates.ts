export class Coordinates {
	constructor(
		readonly latitude: number,
		readonly longitude: number,
	) {
		if (!Number.isFinite(latitude) || Math.abs(latitude) > 90)
			throw new RangeError("Invalid latitude");
		if (!Number.isFinite(longitude) || Math.abs(longitude) > 180)
			throw new RangeError("Invalid longitude");
	}
}
