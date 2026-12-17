import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { Pool } from "pg";
import { expireAccounts, purgeAccessLog } from "./lifecycle";
import { type Delivery, mailContent, mailer } from "./mail";
import { deliverNext } from "./queue";

async function main() {
	const host = process.env.VACATION_SOCKET;
	const origin = new URL(
		process.env.VACATION_WEB_ORIGIN ?? "http://127.0.0.1:5261",
	).origin;
	const send: Delivery | undefined = host
		? async (to, flow, token) => {
				const inbox = process.env.VACATION_TEST_INBOX;
				if (
					inbox &&
					(flow === "verify" || flow === "reset") &&
					/^[a-z0-9_]+@example\.invalid$/.test(to)
				) {
					await writeFile(join(inbox, `${flow}-${to}`), token, { mode: 0o600 });
					return;
				}
				console.info(to, mailContent(origin, flow, token));
			}
		: mailer(origin);
	if (!send || (!host && !process.env.VACATION_DATABASE_URL))
		throw Error("Configure banco e SMTP");
	const pool = new Pool(
		host
			? { host, user: "postgres", database: "vacation_test" }
			: { connectionString: process.env.VACATION_DATABASE_URL },
	);
	let expireAt = 0;
	let cleanAt = 0;
	for (;;) {
		try {
			if (Date.now() >= expireAt) {
				await expireAccounts(pool);
				await purgeAccessLog(pool);
				expireAt = Date.now() + 86400000;
			}
			if (Date.now() >= cleanAt) {
				await pool.query(`DELETE FROM vacation_auth.attempt WHERE at_time<now()-interval '1 hour';
DELETE FROM vacation_auth.outbox WHERE created<now()-interval '1 hour' AND available IS NULL;
DELETE FROM vacation_auth.verification WHERE "expiresAt"<now()`);
				cleanAt = Date.now() + 60000;
			}
			if (!(await deliverNext(pool, send))) await wait(1000);
		} catch {
			console.error("Fila indisponível. Nova tentativa em 5 segundos.");
			await wait(5000);
		}
	}
}
void main();
