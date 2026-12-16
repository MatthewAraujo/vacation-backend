import { BadRequestException } from "@nestjs/common";
import sharp from "sharp";

export async function prepare(buffer: Buffer) {
	try {
		const image = sharp(buffer, {
			limitInputPixels: 32_000_000,
			failOn: "error",
		});
		const meta = await image.metadata();
		if (!["jpeg", "png", "webp"].includes(meta.format) || (meta.pages ?? 1) > 1)
			throw new Error();
		return await image
			.rotate()
			.resize({
				width: 1920,
				height: 1920,
				fit: "inside",
				withoutEnlargement: true,
			})
			.webp({ quality: 84 })
			.toBuffer();
	} catch {
		throw new BadRequestException(
			"Escolha uma foto JPEG, PNG ou WebP válida de até 32 megapixels.",
		);
	}
}
