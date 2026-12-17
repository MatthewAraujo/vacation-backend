import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
const root = new URL("../../api/db/archive/", import.meta.url);
// Drop APP1 metadata only. Preserve JPEG scan data and colour profiles.
function stripMetadata(input) {
	assert.equal(input.readUInt16BE(), 0xffd8);
	const chunks = [input.subarray(0, 2)];
	let index = 2;
	while (index < input.length) {
		assert.equal(input[index], 255);
		const code = input[index + 1];
		if (code === 0xda) return Buffer.concat([...chunks, input.subarray(index)]);
		const next = index + 2 + input.readUInt16BE(index + 2);
		assert(next > index + 2 && next <= input.length);
		if (code !== 0xe1) chunks.push(input.subarray(index, next));
		index = next;
	}
	throw new Error("Missing JPEG scan");
}
const catalog = JSON.parse(readFileSync(new URL("photos.json", root), "utf8"));
for (const photo of catalog) {
	assert(photo.origin && photo.credit && photo.license && photo.licenseURL);
	assert.match(photo.url, /^\/photos\/[a-z-]+\.jpg$/);
	const file = fileURLToPath(new URL(photo.url.slice(1), root));
	const bytes = readFileSync(file);
	const safe = stripMetadata(bytes);
	if (!bytes.equals(safe)) {
		assert(
			process.argv.includes("--strip"),
			photo.url + " has embedded metadata",
		);
		writeFileSync(file, safe);
	}
	assert(!safe.includes("Exif\0\0"));
}
console.log(catalog.length + " archive entries verified");
