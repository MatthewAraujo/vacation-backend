// Etapa 7 · Moderação. Cada decisão vira uma linha em moderation_action com o estado
// anterior, para qualquer moderador poder desfazê-la depois (decisão de 16/12/2026).
import {
	BadRequestException,
	ConflictException,
	NotFoundException,
} from "@nestjs/common";
import type { PoolClient } from "pg";

type Kind = "post" | "place";
export type Decision = {
	action: string;
	rule?: string;
	into?: string;
	sensitive?: boolean;
};

async function record(
	c: PoolClient,
	a: {
		review?: string | null;
		kind: Kind;
		target: string;
		action: string;
		rule?: string | null;
		changes?: boolean;
		previous?: object;
		moderator: string;
	},
) {
	const { rows } = await c.query(
		`INSERT INTO moderation_action(review_id,kind,target,action,rule,changes,previous,moderator)
 VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
		[
			a.review ?? null,
			a.kind,
			a.target,
			a.action,
			a.rule ?? null,
			a.changes ?? true,
			a.previous ?? {},
			a.moderator,
		],
	);
	return rows[0].id as string;
}

async function checkRule(c: PoolClient, rule: string | undefined) {
	if (
		!rule ||
		!(await c.query("SELECT FROM rule WHERE id=$1", [rule])).rowCount
	)
		throw new BadRequestException("Escolha a regra descumprida.");
	return rule;
}

async function setSensitive(c: PoolClient, place: string, on: boolean) {
	const { rowCount } = await c.query(
		on
			? `UPDATE place SET sensitive=true,exact_point=point,point=cell_center(point)
 WHERE id=$1 AND NOT sensitive AND status<>'merged'`
			: `UPDATE place SET sensitive=false,point=exact_point,exact_point=NULL
 WHERE id=$1 AND sensitive`,
		[place],
	);
	if (!rowCount)
		throw new ConflictException(
			on ? "O lugar já é área sensível." : "O lugar não é área sensível.",
		);
}

export async function markSensitive(
	c: PoolClient,
	moderator: string,
	place: string,
	on: boolean,
) {
	await setSensitive(c, place, on);
	return record(c, {
		kind: "place",
		target: place,
		action: on ? "sensitive" : "unsensitive",
		moderator,
	});
}

// Unir: publicações, salvos, acervo e categorias vão para o lugar que fica.
async function merge(c: PoolClient, source: string, into: string) {
	if (!into || into === source)
		throw new BadRequestException("Escolha o lugar que fica.");
	const places = (
		await c.query(
			"SELECT id,status,visible,merged_into FROM place WHERE id=ANY($1) ORDER BY id FOR UPDATE",
			[[source, into]],
		)
	).rows;
	const from = places.find((p) => p.id === source);
	const to = places.find((p) => p.id === into);
	if (!from || from.status === "merged" || from.status === "refused")
		throw new NotFoundException();
	if (!to?.visible)
		throw new ConflictException("O lugar que fica precisa estar no ar.");
	const posts = (
		await c.query(
			"UPDATE post SET place_id=$2 WHERE place_id=$1 RETURNING id",
			[source, into],
		)
	).rows.map((r) => r.id);
	const archive = (
		await c.query(
			"UPDATE archive_item SET place_id=$2 WHERE place_id=$1 RETURNING id",
			[source, into],
		)
	).rows.map((r) => r.id);
	const categories = (
		await c.query(
			`INSERT INTO place_category SELECT $2,category_id FROM place_category WHERE place_id=$1
 ON CONFLICT DO NOTHING RETURNING category_id`,
			[source, into],
		)
	).rows.map((r) => r.category_id);
	const [saves] = (
		await c.query(
			`WITH moved AS (
 DELETE FROM bookmark WHERE kind='place' AND target=$1 RETURNING user_id,created_at
), added AS (
 INSERT INTO bookmark(user_id,kind,target,created_at)
 SELECT user_id,'place',$2,created_at FROM moved ON CONFLICT DO NOTHING RETURNING user_id
) SELECT coalesce((SELECT json_agg(json_build_object('user',user_id,'at',created_at)) FROM moved),'[]') moved,
 coalesce((SELECT json_agg(user_id) FROM added),'[]') added`,
			[source, into],
		)
	).rows;
	await c.query(
		"UPDATE place SET visible=false,status='merged',merged_into=$2 WHERE id=$1",
		[source, into],
	);
	return {
		into,
		status: from.status,
		visible: from.visible,
		posts,
		archive,
		categories,
		moved: saves.moved,
		added: saves.added,
	};
}

type Merged = Awaited<ReturnType<typeof merge>>;
async function unmerge(c: PoolClient, source: string, p: Merged) {
	await c.query(
		"UPDATE place SET merged_into=NULL,status=$2,visible=$3 WHERE id=$1 AND status='merged'",
		[source, p.status, p.visible],
	);
	await c.query(
		"UPDATE post SET place_id=$1 WHERE id=ANY($3) AND place_id=$2",
		[source, p.into, p.posts],
	);
	await c.query(
		"UPDATE archive_item SET place_id=$1 WHERE id=ANY($3) AND place_id=$2",
		[source, p.into, p.archive],
	);
	await c.query(
		"DELETE FROM place_category WHERE place_id=$1 AND category_id=ANY($2)",
		[p.into, p.categories],
	);
	await c.query(
		"DELETE FROM bookmark WHERE kind='place' AND target=$1 AND user_id=ANY($2)",
		[p.into, p.added],
	);
	await c.query(
		`INSERT INTO bookmark(user_id,kind,target,created_at)
 SELECT m->>'user','place',$1,(m->>'at')::timestamptz FROM jsonb_array_elements($2::jsonb) m
 WHERE EXISTS (SELECT FROM vacation_auth."user" u WHERE u.id=m->>'user')
 ON CONFLICT DO NOTHING`,
		[source, JSON.stringify(p.moved)],
	);
}

export async function decide(
	c: PoolClient,
	moderator: string,
	reviewId: string,
	d: Decision,
) {
	const [r] = (
		await c.query(
			"SELECT * FROM review WHERE id::text=$1 AND outcome IS NULL FOR UPDATE",
			[reviewId],
		)
	).rows;
	if (!r) throw new NotFoundException();
	const base = { review: r.id, moderator, target: r.target };
	const { action } = d;
	if (action === "approve" && r.kind === "proposal") {
		const { name, context, lat, lon, category } = r.payload;
		// O aviso de duplicado já foi exibido ao moderador; aprovar é decisão dele.
		const approved = await c.query(
			"UPDATE place SET name=$2,context=$3,point=ST_Point($4,$5,4326),visible=true,status='approved' WHERE id=$1 AND status='pending'",
			[r.target, name, context, lon, lat],
		);
		if (!approved.rowCount) throw new NotFoundException();
		const added = await c.query(
			"INSERT INTO place_category VALUES($1,$2) ON CONFLICT DO NOTHING",
			[r.target, category],
		);
		await record(c, {
			...base,
			kind: "place",
			action,
			previous: { proposal: true, category: added.rowCount ? category : null },
		});
		if (d.sensitive) await markSensitive(c, moderator, r.target, true);
	} else if (action === "approve" && r.kind === "correction") {
		const { name, context, lat, lon, category, version } = r.payload;
		const [before] = (
			await c.query(
				`SELECT name,context,ST_AsGeoJSON(point)::json->'coordinates' point,
 ST_AsGeoJSON(exact_point)::json->'coordinates' exact,corrected_at,sensitive
 FROM place WHERE id=$1 AND visible AND xmin::text=$2 FOR UPDATE`,
				[r.target, version],
			)
		).rows;
		if (!before)
			throw new ConflictException("O lugar mudou. Solicite outra revisão.");
		// corrected_at protege a correção de ser desfeita por uma reimportação do OSM.
		// Em área sensível o ponto corrigido é o exato, e o público segue a célula dele.
		await c.query(
			`UPDATE place SET name=$2,context=$3,corrected_at=now(),
 point=CASE WHEN sensitive THEN cell_center(ST_Point($4,$5,4326)) ELSE ST_Point($4,$5,4326) END,
 exact_point=CASE WHEN sensitive THEN ST_Point($4,$5,4326) END
 WHERE id=$1`,
			[r.target, name, context, lon, lat],
		);
		const added = await c.query(
			"INSERT INTO place_category VALUES($1,$2) ON CONFLICT DO NOTHING",
			[r.target, category],
		);
		await record(c, {
			...base,
			kind: "place",
			action,
			previous: {
				correction: true,
				name: before.name,
				context: before.context,
				point: before.point,
				exact: before.exact,
				correctedAt: before.corrected_at,
				category: added.rowCount ? category : null,
			},
		});
	} else if (action === "remove" && r.kind === "post") {
		const rule = await checkRule(c, d.rule);
		// As fotos ficam guardadas: a rota delas só serve publicação no ar.
		const { rowCount } = await c.query(
			"UPDATE post SET visible=false WHERE id=$1 AND visible",
			[r.target],
		);
		if (!rowCount) throw new NotFoundException();
		await record(c, { ...base, kind: "post", action, rule });
	} else if (action === "hide" && r.kind === "place") {
		const rule = await checkRule(c, d.rule);
		const { rowCount } = await c.query(
			"UPDATE place SET visible=false WHERE id=$1 AND visible",
			[r.target],
		);
		if (!rowCount) throw new NotFoundException();
		await record(c, { ...base, kind: "place", action, rule });
	} else if (
		action === "merge" &&
		(r.kind === "proposal" || r.kind === "place")
	) {
		const previous = await merge(c, r.target, d.into ?? "");
		await record(c, { ...base, kind: "place", action, previous });
	} else if (action === "dismiss") {
		if (r.kind === "proposal") {
			// Recusado: as publicações nele seguem só para o autor, que escolhe outro lugar.
			await c.query(
				"UPDATE place SET status='refused' WHERE id=$1 AND status='pending'",
				[r.target],
			);
			await record(c, {
				...base,
				kind: "place",
				action,
				previous: { status: "pending" },
			});
		} else
			await record(c, {
				...base,
				kind: r.kind === "post" ? "post" : "place",
				action,
				changes: false,
			});
	} else throw new BadRequestException();
	await c.query("UPDATE review SET outcome=$2,decided_at=now() WHERE id=$1", [
		r.id,
		action,
	]);
}

export async function undo(c: PoolClient, moderator: string, id: string) {
	const [a] = (
		await c.query(
			"SELECT * FROM moderation_action WHERE id::text=$1 FOR UPDATE",
			[id],
		)
	).rows;
	if (!a) throw new NotFoundException();
	if (a.undone_at) throw new ConflictException("Esta decisão já foi desfeita.");
	// Desfazer fora de ordem misturaria estados: a mais recente sai primeiro.
	if (
		(
			await c.query(
				`SELECT FROM moderation_action m WHERE m.kind=$1 AND m.target=$2 AND m.id<>$3
 AND m.created_at>(SELECT created_at FROM moderation_action WHERE id=$3)
 AND m.undone_at IS NULL AND m.changes`,
				[a.kind, a.target, a.id],
			)
		).rowCount
	)
		throw new ConflictException(
			"Desfaça antes a decisão mais recente sobre este item.",
		);
	const p = a.previous;
	const gone = () => {
		throw new NotFoundException("O conteúdo não existe mais.");
	};
	switch (a.action) {
		case "remove":
			if (
				!(await c.query("UPDATE post SET visible=true WHERE id=$1", [a.target]))
					.rowCount
			)
				gone();
			break;
		case "hide":
			if (
				!(
					await c.query(
						"UPDATE place SET visible=true WHERE id=$1 AND status='approved'",
						[a.target],
					)
				).rowCount
			)
				gone();
			break;
		case "approve":
			if (p.correction)
				await c.query(
					`UPDATE place SET name=$2,context=$3,corrected_at=$4,
 point=ST_SetSRID(ST_GeomFromGeoJSON(json_build_object('type','Point','coordinates',$5::json)),4326),
 exact_point=CASE WHEN $6::json IS NULL THEN NULL ELSE
  ST_SetSRID(ST_GeomFromGeoJSON(json_build_object('type','Point','coordinates',$6::json)),4326) END
 WHERE id=$1`,
					[
						a.target,
						p.name,
						p.context,
						p.correctedAt,
						JSON.stringify(p.point),
						p.exact ? JSON.stringify(p.exact) : null,
					],
				);
			else if (
				!(
					await c.query(
						"UPDATE place SET visible=false,status='pending' WHERE id=$1 AND status='approved'",
						[a.target],
					)
				).rowCount
			)
				gone();
			if (p.category)
				await c.query(
					"DELETE FROM place_category WHERE place_id=$1 AND category_id=$2",
					[a.target, p.category],
				);
			break;
		case "merge":
			await unmerge(c, a.target, p);
			break;
		case "dismiss":
			if (p.status)
				await c.query(
					"UPDATE place SET status=$2 WHERE id=$1 AND status='refused'",
					[a.target, p.status],
				);
			break;
		case "sensitive":
		case "unsensitive":
			await setSensitive(c, a.target, a.action === "unsensitive");
			break;
	}
	await c.query(
		"UPDATE moderation_action SET undone_at=now(),undone_by=$2 WHERE id=$1",
		[a.id, moderator],
	);
	// A denúncia ou sugestão volta para a fila, para uma nova decisão.
	if (a.review_id)
		await c.query(
			"UPDATE review SET outcome=NULL,decided_at=NULL WHERE id=$1",
			[a.review_id],
		);
}
