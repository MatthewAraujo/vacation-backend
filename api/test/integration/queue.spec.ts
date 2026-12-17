import { Pool } from "pg";
import { expect, it } from "vitest";
import { deliverNext, enqueue, reserveAttempt } from "../../src/identity/queue";

it.skipIf(!process.env.VACATION_SOCKET)(
	"retries delivery, limits concurrency and reserves failed attempts",
	async () => {
		const db = new Pool({
			host: process.env.VACATION_SOCKET,
			user: "postgres",
			database: "vacation_test",
		});
		try {
			const email = "queue@example.invalid";
			const add = enqueue(db);
			await add(email, "verify", "test");
			await deliverNext(db, async () => {
				throw Error("temporary");
			});
			await db.query(
				"UPDATE vacation_auth.outbox SET available=now() WHERE recipient=$1 AND attempts=1",
				[email],
			);
			let delivered = 0;
			const send = async () => {
				delivered++;
			};
			await Promise.all([deliverNext(db, send), deliverNext(db, send)]);
			expect(delivered).toBe(1);
			await Promise.all(
				Array.from({ length: 4 }, () => add(email, "verify", "test")),
			);
			expect(
				(
					await db.query(
						"SELECT id FROM vacation_auth.outbox WHERE recipient=$1",
						[email],
					)
				).rowCount,
			).toBe(3);
			const ids = await Promise.all(
				Array.from({ length: 11 }, () =>
					reserveAttempt(db, email, "queue-test"),
				),
			);
			expect(ids.filter(Boolean)).toHaveLength(10);
		} finally {
			await db.end();
		}
	},
);
