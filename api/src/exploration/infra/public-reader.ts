import {
	Injectable,
	type OnModuleDestroy,
	ServiceUnavailableException,
} from "@nestjs/common";
import { Pool } from "pg";
import { publicSearch } from "../../places/search";
import {
	type MapQuery,
	MapReader,
	type Marker,
} from "../application/map-reader";
import { cards, feed, groups, ORDER, type Sort, spatial } from "./spatial";

@Injectable()
export class PublicReader extends MapReader implements OnModuleDestroy {
	private readonly pool = process.env.VACATION_SOCKET
		? new Pool({
				host: process.env.VACATION_SOCKET,
				database: "vacation_test",
				user: "postgres",
				max: 4,
				statement_timeout: 8000,
			})
		: process.env.VACATION_DATABASE_URL
			? new Pool({
					connectionString: process.env.VACATION_DATABASE_URL,
					max: 4,
					statement_timeout: 8000,
					connectionTimeoutMillis: 3000,
				})
			: null;

	async onModuleDestroy() {
		await this.pool?.end();
	}
	private async rows(sql: string, args: unknown[]) {
		if (!this.pool)
			throw new ServiceUnavailableException("Database unavailable");
		return (await this.pool.query(sql, args)).rows;
	}

	async readPublicMarkers(query: MapQuery): Promise<Marker[]> {
		const { sql, args } = spatial(query);
		const results = await this.rows(sql + groups, args);
		return results.map(
			({ latitude, longitude, cell, places, posts, archives, id }) => {
				const pos = { latitude, longitude };
				if (places > 1)
					return {
						...pos,
						kind: "cluster",
						cell,
						publicPostCount: posts,
						archivePlaceCount: archives,
					};
				if (posts)
					return {
						...pos,
						kind: "community",
						placeId: id,
						publicPostCount: posts,
					};
				return { ...pos, kind: "archive", placeId: id };
			},
		);
	}
	async gallery(
		query: MapQuery,
		cell: string | undefined,
		limit: number,
		offset: number,
	) {
		const { sql, args } = spatial(query);
		const rows = await this.rows(sql + cards, [
			...args,
			cell ?? null,
			limit + 1,
			offset,
		]);
		return {
			items: rows.slice(0, limit),
			nextOffset: rows.length > limit ? offset + limit : null,
		};
	}

	async feed(
		query: MapQuery,
		cell: string | undefined,
		sort: Sort,
		limit: number,
		offset: number,
	) {
		const { sql, args } = spatial(query);
		const [{ total, places, items }] = await this.rows(sql + feed(sort), [
			...args,
			cell ?? null,
			limit + 1,
			offset,
		]);
		return {
			total,
			places,
			items: items.slice(0, limit),
			nextOffset: items.length > limit ? offset + limit : null,
		};
	}

	async search(q: string) {
		const { sql, args } = publicSearch(q);
		return { items: await this.rows(sql, args) };
	}
	async place(
		id: string,
		limit: number,
		offset: number,
		sort: Sort = "recent",
	) {
		const [place] = await this.rows(
			`SELECT id,name,context,ST_X(point) longitude,ST_Y(point) latitude,origin,
 ARRAY(SELECT category_id FROM vacation.place_category WHERE place_id=l.id ORDER BY category_id) categories,
 ARRAY(SELECT json_build_object('id',id,'username',username,'cover',cover,'alt',alt,
 'title',title,'publishedAt',"publishedAt",'experienceDate',experience_date,'saves',saves)
 FROM (SELECT p.*,p.published_at AS "publishedAt",(SELECT count(*)::int FROM vacation.bookmark b
  WHERE b.kind='post' AND b.target=p.id) AS saves
  FROM vacation.public_post p WHERE place_id=l.id) p ORDER BY ${ORDER[sort]} LIMIT $2 OFFSET $3) posts,
 ARRAY(SELECT json_build_object('source',source,'credit',credit,'license',license,'origin',origin,'url',url,'alt',alt)
 FROM vacation.archive_item WHERE place_id=l.id AND authorized ORDER BY id LIMIT $2 OFFSET $3) archive,
 (SELECT json_build_object('title',title,'extract',extract,'url',url,'license',license)
  FROM vacation.place_wiki WHERE place_id=l.id) wikipedia
 FROM vacation.place l WHERE visible
 AND id=coalesce((SELECT merged_into FROM vacation.place WHERE id=$1),$1)`,
			[id, limit + 1, offset],
		);
		if (!place) return null;
		const more = place.posts.length > limit || place.archive.length > limit;
		return {
			...place,
			posts: place.posts.slice(0, limit),
			archive: place.archive.slice(0, limit),
			nextOffset: more ? offset + limit : null,
		};
	}

	// Base aberta sob ODbL: só a tabela de lugares, nada de contas ou publicações.
	async openPlaces() {
		const [{ body }] = await this.rows(
			`SELECT json_build_object(
 'type','FeatureCollection',
 'license','ODbL-1.0',
 'licenseUrl','https://opendatacommons.org/licenses/odbl/1-0/',
 'attribution','Contém dados do OpenStreetMap, © colaboradores do OpenStreetMap, disponíveis sob a ODbL',
 'generatedAt',now(),
 'features',coalesce(json_agg(json_build_object(
  'type','Feature','id',id,
  'geometry',json_build_object('type','Point','coordinates',json_build_array(longitude,latitude)),
  'properties',json_build_object('name',name,'context',context,'categories',categories,'origin',origin,'osmId',osm_id)
 ) ORDER BY id),'[]'))::text body FROM vacation.open_place`,
			[],
		);
		return body as string;
	}

	async post(id: string) {
		const [post] = await this.rows(
			`SELECT p.id,p.title,p.body,p.username,p.experience_date "experienceDate",p.published_at "publishedAt",
 json_build_object('id',l.id,'name',l.name,'context',l.context,'latitude',ST_Y(l.point),'longitude',ST_X(l.point)) place,
 ARRAY(SELECT json_build_object('url',url,'alt',alt) FROM vacation.media WHERE post_id=p.id ORDER BY position) photos
 FROM vacation.public_post p JOIN vacation.place l ON l.id=p.place_id WHERE p.id=$1`,
			[id],
		);
		return post;
	}
}
