// Etapa 5: o arquivo público não tem GPS (nem EXIF, XMP ou IPTC).
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { prepare } from "../../src/posts/photos";

const gps = {
	IFD0: { Make: "Teste" },
	IFD3: {
		GPSLatitudeRef: "S",
		GPSLatitude: "22/1 54/1 0/1",
		GPSLongitudeRef: "W",
		GPSLongitude: "43/1 10/1 0/1",
	},
};
const base = () =>
	sharp({ create: { width: 40, height: 30, channels: 3, background: "red" } });

describe("Fotos públicas", () => {
	for (const [format, make] of [
		["jpeg", () => base().jpeg()],
		["png", () => base().png()],
		["webp", () => base().webp()],
	] as const)
		it(`remove GPS de ${format}`, async () => {
			const input = await make().withExif(gps).toBuffer();
			const before = await sharp(input).metadata();
			expect(before.exif?.includes(Buffer.from("S\0"))).toBe(true);
			const output = await prepare(input);
			const after = await sharp(output).metadata();
			expect(after.format).toBe("webp");
			expect(after.exif).toBeUndefined();
			expect(after.xmp).toBeUndefined();
			expect(after.iptc).toBeUndefined();
			expect(output.includes(Buffer.from("GPS"))).toBe(false);
		});
});
