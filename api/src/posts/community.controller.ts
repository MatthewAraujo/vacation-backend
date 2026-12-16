import { randomUUID } from "node:crypto";
import {
	BadRequestException,
	Body,
	ConflictException,
	Controller,
	Delete,
	type ExecutionContext,
	ForbiddenException,
	Get,
	Header,
	Inject,
	Injectable,
	NotFoundException,
	Param,
	Post,
	Req,
	ServiceUnavailableException,
	StreamableFile,
	UnauthorizedException,
	UploadedFiles,
	UseGuards,
	UseInterceptors,
} from "@nestjs/common";
import { FilesInterceptor } from "@nestjs/platform-express";
import type { PoolClient } from "pg";
import { IdentityService } from "../identity/identity.service";
import { checkExperienceDate } from "./experience-date";
import { prepare } from "./photos";

type Member = { uid: string; moderator: boolean };
type Input = Record<string, unknown>;
function value(x: unknown, max = 180, optional = false) {
	const s = typeof x === "string" ? x.trim() : "";
	if ((!optional && !s) || s.length > max || s.includes("\0"))
		throw new BadRequestException("Confira os campos preenchidos.");
	return s;
}
@Injectable()
export class MemberGuard {
	constructor(
		@Inject(IdentityService) private readonly identity: IdentityService,
	) {}
	async canActivate(ctx: ExecutionContext) {
		const req = ctx.switchToHttp().getRequest();
		if (
			req.method !== "GET" &&
			req.headers.origin !==
				new URL(process.env.VACATION_WEB_ORIGIN ?? "http://127.0.0.1:5261")
					.origin
		)
			throw new ForbiddenException();
		const uid = await this.identity.session(req.headers.cookie ?? "");
		if (!uid) throw new UnauthorizedException("Entre para continuar.");
		const result = await this.identity.database?.query(
			"SELECT EXISTS(SELECT FROM vacation.moderator WHERE user_id=$1) AS moderator FROM vacation.profile_public WHERE id=$1",
			[uid],
		);
		if (!result?.rowCount)
			throw new ForbiddenException("Complete seu perfil antes de continuar.");
		req.uid = uid;
		req.moderator = result.rows[0].moderator;
		return true;
	}
}

@Controller("community")
export class CommunityController {
	constructor(
		@Inject(IdentityService) private readonly identity: IdentityService,
	) {}
	get db() {
		if (!this.identity.database) throw new ServiceUnavailableException();
		return this.identity.database;
	}
	private async transaction<T>(work: (c: PoolClient) => Promise<T>) {
		const c = await this.db.connect();
		try {
			await c.query("BEGIN");
			await c.query("SET LOCAL search_path=vacation,public");
			const result = await work(c);
			await c.query("COMMIT");
			return result;
		} catch (e) {
			await c.query("ROLLBACK");
			if ((e as { code?: string }).code === "23505")
				throw new ConflictException("Já existe uma sugestão para este local.");
			throw e;
		} finally {
			c.release();
		}
	}

	@Get("archive/:id")
	@Header("Cache-Control", "private, no-store")
	async archive(@Param("id") id: string) {
		const { rows } = await this.db.query(
			"SELECT a.bytes FROM vacation.archive_photo a JOIN vacation.archive_item i ON i.id=a.item_id JOIN vacation.place l ON l.id=i.place_id WHERE l.visible AND i.authorized AND a.item_id=$1",
			[id],
		);
		if (!rows.length) throw new NotFoundException();
		return new StreamableFile(rows[0].bytes, { type: "image/jpeg" });
	}
	@Get("photos/:id")
	@Header("Cache-Control", "private, no-store")
	async photo(
		@Param("id") id: string,
		@Req() req: { headers: { cookie?: string } },
	) {
		const url = `/api/community/photos/${id}`;
		let { rows } = await this.db.query(
			"SELECT m.image FROM vacation.media m JOIN vacation.public_post p ON p.id=m.post_id WHERE m.url=$1 AND m.image IS NOT NULL",
			[url],
		);
		// Publicação em lugar pendente ou recusado: só o autor vê as fotos.
		if (!rows.length && req.headers.cookie) {
			const uid = await this.identity.session(req.headers.cookie);
			if (uid)
				({ rows } = await this.db.query(
					`SELECT m.image FROM vacation.media m JOIN vacation.post p ON p.id=m.post_id
 WHERE m.url=$1 AND m.image IS NOT NULL AND p.visible AND p.author_id=$2`,
					[url, uid],
				));
		}
		if (!rows.length) throw new NotFoundException();
		return new StreamableFile(rows[0].image, { type: "image/webp" });
	}

	@Get("mine")
	@Header("Cache-Control", "no-store")
	@UseGuards(MemberGuard)
	async mine(@Req() m: Member) {
		const posts = await this.db.query(
			`SELECT p.id,coalesce(p.title,l.name) AS name,l.status AS "placeStatus" FROM vacation.post p JOIN vacation.place l ON p.place_id=l.id
 WHERE author_id=$1 AND p.visible AND (l.visible OR l.status<>'approved') ORDER BY published_at DESC`,
			[m.uid],
		);
		const saved = await this.db.query(
			`SELECT b.kind,b.target AS id,coalesce(p.title,l.name) AS name,
 l.id AS "placeId",l.name AS "placeName",ST_Y(l.point) AS latitude,ST_X(l.point) AS longitude
 FROM vacation.bookmark b
 LEFT JOIN vacation.public_post p ON b.kind='post' AND p.id=b.target
 JOIN vacation.place l ON l.id=CASE WHEN b.kind='place' THEN b.target ELSE p.place_id END AND l.visible
 WHERE b.user_id=$1 ORDER BY b.created_at DESC`,
			[m.uid],
		);
		const reviews = m.moderator
			? await this.db.query(
					"SELECT id,kind,target,reason,payload FROM vacation.review WHERE outcome IS NULL ORDER BY created_at LIMIT 100",
				)
			: { rows: [] };
		const suggestions = await this.db.query(
			"SELECT id,kind,target,payload->>'name' AS name,outcome FROM vacation.review WHERE reporter=$1 AND kind IN ('proposal','correction') ORDER BY created_at DESC",
			[m.uid],
		);
		return {
			posts: posts.rows,
			saved: saved.rows,
			moderator: m.moderator,
			reviews: reviews.rows,
			suggestions: suggestions.rows,
		};
	}

	@Post("save")
	@UseGuards(MemberGuard)
	async save(@Req() m: Member, @Body() data: Input) {
		const id = value(data.target),
			kind = data.kind;
		if ((kind !== "place" && kind !== "post") || typeof data.save !== "boolean")
			throw new BadRequestException();
		if (!data.save)
			await this.db.query(
				"DELETE FROM vacation.bookmark WHERE user_id=$1 AND kind=$2 AND target=$3",
				[m.uid, kind, id],
			);
		else {
			const ok = await this.db.query(
				kind === "post"
					? "SELECT FROM vacation.public_post WHERE id=$1"
					: "SELECT FROM vacation.place WHERE visible AND id=$1",
				[id],
			);
			if (!ok.rowCount) throw new NotFoundException();
			await this.db.query(
				"INSERT INTO vacation.bookmark(user_id,kind,target) VALUES($1,$2,$3) ON CONFLICT DO NOTHING",
				[m.uid, kind, id],
			);
		}
		return { ok: true };
	}

	@Post("post")
	@UseGuards(MemberGuard)
	@UseInterceptors(
		FilesInterceptor("photos", 10, {
			limits: { fileSize: 5242880, fields: 10, fieldSize: 16000, parts: 22 },
		}),
	)
	async publish(
		@Req() m: Member,
		@Body() form: Input,
		@UploadedFiles() files: { buffer: Buffer }[],
	) {
		if (form.confirm !== "true")
			throw new BadRequestException("Confirme os direitos das fotos.");
		const editing = value(form.id, 100, true),
			id = editing || randomUUID(),
			place = value(form.place);
		const title = value(form.title, 160, true) || null,
			body = value(form.body, 4000, true) || null,
			date = value(form.date, 10, true) || null;
		if (date) {
			const check = checkExperienceDate(date);
			if (!check.ok) throw new BadRequestException(check.reason);
		}
		let order: Input[];
		try {
			order = JSON.parse(String(form.order));
		} catch {
			throw new BadRequestException();
		}
		if (
			!Array.isArray(order) ||
			order.length < 1 ||
			order.length > 10 ||
			order.some((item) => !item || typeof item !== "object") ||
			order.filter((item) => !item.url).length !== files.length
		)
			throw new BadRequestException("Selecione entre 1 e 10 fotos.");
		const ready: Buffer[] = [];
		for (const file of files) ready.push(await prepare(file.buffer));
		return this.transaction(async (c) => {
			// Lugar no ar, ou lugar pendente sugerido pelo próprio autor (RN-PLC-10).
			if (
				!(
					await c.query(
						"SELECT FROM place WHERE id=$1 AND (visible OR (status='pending' AND suggested_by=$2)) FOR SHARE",
						[place, m.uid],
					)
				).rowCount
			)
				throw new NotFoundException();
			const prior = new Map<string, Buffer>();
			if (editing) {
				const [current] = (
					await c.query(
						`SELECT p.place_id,l.status FROM post p JOIN place l ON l.id=p.place_id
 WHERE p.id=$1 AND p.author_id=$2 AND p.visible FOR UPDATE OF p`,
						[id, m.uid],
					)
				).rows;
				if (!current) throw new ForbiddenException();
				// O lugar só muda quando a sugestão do lugar atual foi recusada (MAT-72).
				if (current.place_id !== place && current.status !== "refused")
					throw new ConflictException(
						"O lugar só pode ser trocado se a sugestão dele for recusada.",
					);
				await c.query(
					"UPDATE post SET title=$1,body=$2,experience_date=$3,place_id=$4 WHERE id=$5",
					[title, body, date, place, id],
				);
				for (const row of (
					await c.query(
						"DELETE FROM media WHERE post_id=$1 RETURNING url,image",
						[id],
					)
				).rows)
					prior.set(row.url, row.image);
			} else
				await c.query(
					"INSERT INTO post(id,place_id,author_id,title,body,experience_date,published_at,visible) VALUES($1,$2,$3,$4,$5,$6,now(),true)",
					[id, place, m.uid, title, body, date],
				);
			for (const [index, item] of order.entries()) {
				const url = item.url
					? value(item.url)
					: `/api/community/photos/${randomUUID()}`;
				const image = item.url ? prior.get(url) : ready.shift();
				if (!image) throw new BadRequestException("Foto indisponível.");
				prior.delete(url);
				await c.query(
					"INSERT INTO media(post_id,position,url,alt,image) VALUES($1,$2,$3,$4,$5)",
					[
						id,
						index + 1,
						url,
						value(item.alt, 200, true) || title || "Fotografia do lugar",
						image,
					],
				);
			}
			return { id };
		});
	}

	@Get("post/:id")
	@Header("Cache-Control", "no-store")
	@UseGuards(MemberGuard)
	async own(@Req() m: Member, @Param("id") id: string) {
		const [post] = (
			await this.db.query(
				`SELECT p.id,p.title,p.body,u.username,p.experience_date "experienceDate",p.published_at "publishedAt",
 json_build_object('id',l.id,'name',l.name,'context',l.context,'latitude',ST_Y(l.point),'longitude',ST_X(l.point),'status',l.status) place,
 ARRAY(SELECT json_build_object('url',url,'alt',alt) FROM vacation.media WHERE post_id=p.id ORDER BY position) photos
 FROM vacation.post p JOIN vacation.place l ON l.id=p.place_id JOIN vacation.profile_public u ON u.id=p.author_id
 WHERE p.id=$1 AND p.author_id=$2 AND p.visible`,
				[value(id, 100), m.uid],
			)
		).rows;
		if (!post) throw new NotFoundException();
		return post;
	}

	@Delete("post/:id")
	@UseGuards(MemberGuard)
	async remove(@Req() m: Member, @Param("id") id: string) {
		return this.transaction(async (c) => {
			if (
				!(
					await c.query(
						"SELECT FROM post WHERE id=$1 AND author_id=$2 FOR UPDATE",
						[id, m.uid],
					)
				).rowCount
			)
				throw new ForbiddenException();
			await c.query("DELETE FROM media WHERE post_id=$1", [id]);
			await c.query("DELETE FROM bookmark WHERE target=$1 AND kind='post'", [
				id,
			]);
			await c.query("DELETE FROM post WHERE id=$1", [id]);
			return { ok: true };
		});
	}

	@Post("review")
	@UseGuards(MemberGuard)
	async review(@Req() m: Member, @Body() data: Input) {
		const kind = value(data.kind),
			id = randomUUID();
		if (!["place", "post", "proposal", "correction"].includes(kind))
			throw new BadRequestException();
		const target = kind === "proposal" ? id : value(data.target);
		const reason = value(data.reason, 1000);
		return this.transaction(async (c) => {
			let payload = null;
			let version: string | undefined;
			if (kind !== "proposal") {
				const exists = await c.query(
					kind === "post"
						? "SELECT FROM public_post WHERE id=$1"
						: "SELECT xmin::text AS version FROM place WHERE visible AND id=$1",
					[target],
				);
				if (!exists.rowCount) throw new NotFoundException();
				version = exists.rows[0].version;
			}
			if (kind === "proposal" || kind === "correction") {
				const name = value(data.name),
					context = value(data.context),
					category = value(data.category),
					lat = data.lat,
					lon = data.lon;
				if (
					typeof lat !== "number" ||
					typeof lon !== "number" ||
					!(lat >= -90 && lat <= 90 && lon >= -180 && lon < 180)
				)
					throw new BadRequestException("Coordenadas inválidas.");
				if (
					!(await c.query("SELECT FROM category WHERE id=$1", [category]))
						.rowCount
				)
					throw new BadRequestException();
				// RN-PLC-11: nome parecido a até 50 m avisa; quem sugere confirma e o moderador decide.
				const duplicates = (
					await c.query(
						"SELECT id,name,context,pending FROM similar_places($1,$2,$3,$4)",
						[name, lon, lat, kind === "correction" ? target : null],
					)
				).rows;
				if (duplicates.length && data.confirm !== true)
					throw new ConflictException({
						message:
							"Já existe um lugar com nome parecido a até 50 m. Confira se não é o mesmo antes de enviar.",
						duplicates,
					});
				payload = { name, context, category, lat, lon, version, duplicates };
			}
			await c.query(
				"INSERT INTO review(id,reporter,kind,target,reason,payload) VALUES($1,$2,$3,$4,$5,$6)",
				[id, m.uid, kind, target, reason, payload],
			);
			if (kind === "proposal" && payload) {
				// O lugar pendente existe desde já: o autor pode publicar nele, só ele vê.
				await c.query(
					`INSERT INTO place(id,name,context,point,visible,origin,status,suggested_by)
 VALUES($1,$2,$3,ST_Point($4,$5,4326),false,'community','pending',$6)`,
					[
						target,
						payload.name,
						payload.context,
						payload.lon,
						payload.lat,
						m.uid,
					],
				);
				await c.query("INSERT INTO place_category VALUES($1,$2)", [
					target,
					payload.category,
				]);
				return {
					id,
					place: {
						id: target,
						name: payload.name,
						context: payload.context,
						latitude: payload.lat,
						longitude: payload.lon,
						status: "pending",
					},
				};
			}
			return { id };
		});
	}

	@Post("moderate")
	@UseGuards(MemberGuard)
	async decide(@Req() m: Member, @Body() data: Input) {
		if (!m.moderator) throw new ForbiddenException();
		const action = value(data.action);
		return this.transaction(async (c) => {
			const [r] = (
				await c.query(
					"SELECT * FROM review WHERE id::text=$1 AND outcome IS NULL FOR UPDATE",
					[value(data.id)],
				)
			).rows;
			if (!r) throw new NotFoundException();
			if (action === "approve" && r.payload) {
				const { name, context, lat, lon, category } = r.payload;
				// O aviso de duplicado já foi exibido ao moderador; aprovar é decisão dele.
				if (r.kind === "proposal") {
					const approved = await c.query(
						"UPDATE place SET name=$2,context=$3,point=ST_Point($4,$5,4326),visible=true,status='approved' WHERE id=$1 AND status='pending'",
						[r.target, name, context, lon, lat],
					);
					if (!approved.rowCount) throw new NotFoundException();
				} else {
					// corrected_at protege a correção de ser desfeita por uma reimportação do OSM.
					const updated = await c.query(
						"UPDATE place SET name=$2,context=$3,point=ST_Point($4,$5,4326),corrected_at=now() WHERE id=$1 AND visible AND xmin::text=$6",
						[r.target, name, context, lon, lat, r.payload.version],
					);
					if (!updated.rowCount)
						throw new ConflictException(
							"O lugar mudou. Solicite outra revisão.",
						);
				}
				await c.query(
					"INSERT INTO place_category VALUES($1,$2) ON CONFLICT DO NOTHING",
					[r.target, category],
				);
			} else if (action === "hide" && ["post", "place"].includes(r.kind)) {
				await c.query(
					r.kind === "post"
						? "UPDATE post SET visible=false WHERE id=$1"
						: "UPDATE place SET visible=false WHERE id=$1",
					[r.target],
				);
			} else if (action === "remove" && r.kind === "post") {
				await c.query("UPDATE post SET visible=false WHERE id=$1", [r.target]);
				await c.query("DELETE FROM media WHERE post_id=$1", [r.target]);
			} else if (action === "dismiss" && r.kind === "proposal") {
				// Recusado: as publicações nele seguem só para o autor, que escolhe outro lugar.
				await c.query(
					"UPDATE place SET status='refused' WHERE id=$1 AND status='pending'",
					[r.target],
				);
			} else if (action !== "dismiss") throw new BadRequestException();
			await c.query(
				"UPDATE review SET outcome=$2,decided_at=now() WHERE id=$1",
				[r.id, action],
			);
			return { ok: true };
		});
	}
}
