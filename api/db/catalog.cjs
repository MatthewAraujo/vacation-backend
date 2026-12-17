const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const catalog = require("./archive/photos.json");
module.exports = async (client) => {
	await client.query(`SET LOCAL search_path=vacation,public;
 INSERT INTO region VALUES ('rio','Rio de Janeiro','Brasil','city',ST_Point(-43.19,-22.94,4326)),('centro','Centro','Rio de Janeiro, Brasil','neighborhood',ST_Point(-43.18,-22.907,4326)),('br','Brasil','','country',ST_Point(-51,-12,4326));`);
	for (const p of catalog) {
		await client.query(
			"INSERT INTO place(id,name,context,point,visible,origin) VALUES ($1,$2,$3,ST_Point($4,$5,4326),true,'archive')",
			[p.id, p.name, p.context, p.longitude, p.latitude],
		);
		await client.query("INSERT INTO place_category VALUES ($1,$2)", [
			p.id,
			p.category,
		]);
		await client.query(
			"INSERT INTO archive_item VALUES ($1,$1,'Wikimedia Commons',$2,$3,$4,$5,$6,$7,true)",
			[
				p.id,
				p.title,
				p.credit,
				p.origin,
				p.license,
				`/api/community/archive/${p.id}`,
				p.name,
			],
		);
		await client.query("INSERT INTO archive_photo VALUES($1,$2)", [
			p.id,
			readFileSync(join(__dirname, "archive", p.url)),
		]);
	}
};
