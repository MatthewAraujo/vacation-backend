// Exercise the compiled API as an HTTP consumer with the isolated demo fixtures.
const assert = require("node:assert/strict");
const { startApplication } = require("../dist/application");

async function run() {
	const app = await startApplication(0);
	try {
		const base = await app.getUrl();
		const get = async (path) => {
			const response = await fetch(base + path);
			assert.equal(response.status, 200);
			return response.json();
		};
		const { items: cities } = await get("/search?q=Rio%20de%20Janeiro");
		assert.equal(cities[0].kind, "city");
		const query = "west=-43.21&south=-22.95&east=-43.15&north=-22.90&zoom=5";
		const map = `/exploration/map?${query}`;
		const gallery = `/exploration/gallery?${query}`;
		const before = await get(map);
		// Até 60 lugares, cada um é um marcador (Especificação 0.2).
		assert.deepEqual(
			before.markers.map((m) => [m.kind, m.placeId, m.publicPostCount]),
			[
				["archive", "cafe", undefined],
				["community", "museum", 2],
			],
		);
		const { items } = await get(gallery);
		const museum = items.find((item) => item.kind === "community");
		const filtered = await get(`${gallery}&categoryId=cafes`);
		assert.equal(filtered.items.length, 1);
		assert.equal(filtered.items[0].attribution.credit, "Teste");
		const place = await get(`/places/${museum.placeId}`);
		const post = await get(`/posts/${place.posts[0].id}`);
		assert.equal(post.place.id, place.id);
		assert.equal(post.photos[0].url, museum.cover);
		assert.deepEqual(await get(map), before);
		console.log("HTTP journey passed");
	} finally {
		await app.close();
	}
}
run();
