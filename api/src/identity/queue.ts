import type { Pool } from "pg";
import type { Delivery } from "./mail";

async function locked<T>(
	pool: Pool,
	work: (db: import("pg").PoolClient) => Promise<T>,
) {
	const db = await pool.connect();
	try {
		await db.query("BEGIN");
		const result = await work(db);
		await db.query("COMMIT");
		return result;
	} catch (e) {
		await db.query("ROLLBACK");
		throw e;
	} finally {
		db.release();
	}
}

export function reserveAttempt(pool: Pool, address: string, client: string) {
	return locked(pool, async (db) => {
		for (const key of [`client:${client}`, `email:${address}`]) {
			await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
				key,
			]);
		}
		const result = await db.query(
			`INSERT INTO vacation_auth.attempt(address,client)
 SELECT $1,$2 WHERE
 (SELECT count(*) FROM vacation_auth.attempt WHERE address=$1 AND at_time>now()-interval '15 minutes')<10
 AND (SELECT count(*) FROM vacation_auth.attempt WHERE client=$2 AND at_time>now()-interval '1 hour')<50 RETURNING id`,
			[address, client],
		);
		return result.rows[0]?.id;
	});
}

export function enqueue(pool: Pool): Delivery {
	return async (email, flow, token) =>
		locked(pool, async (db) => {
			const recipient = email.toLowerCase();
			await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1,0))", [
				`mail:${recipient}`,
			]);
			await db.query(
				`INSERT INTO vacation_auth.outbox(recipient,flow,token)
SELECT $1,$2,$3 WHERE (SELECT count(*) FROM vacation_auth.outbox WHERE recipient=$1 AND created>now()-interval '1 hour')<3`,
				[recipient, flow, token],
			);
		});
}
export function deliverNext(pool: Pool, send: Delivery) {
	return locked(pool, async (db) => {
		const {
			rows: [job],
		} = await db.query(
			"SELECT * FROM vacation_auth.outbox WHERE available<=now() ORDER BY available,id LIMIT 1 FOR UPDATE SKIP LOCKED",
		);
		if (!job) return false;
		try {
			await send(job.recipient, job.flow, job.token);
		} catch {
			await db.query(
				`UPDATE vacation_auth.outbox SET attempts=attempts+1,
available=CASE WHEN attempts<5 THEN now()+interval '1 minute' * power(2,attempts) END,
token=CASE WHEN attempts<5 THEN token ELSE '' END WHERE id=$1`,
				[job.id],
			);
			return true;
		}
		await db.query(
			"UPDATE vacation_auth.outbox SET available=NULL,token='' WHERE id=$1",
			[job.id],
		);
		return true;
	});
}
