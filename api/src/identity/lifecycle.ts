import type { Pool } from "pg";

export async function expireAccounts(db: Pool) {
	return db.query(`DELETE FROM vacation_auth."user"
WHERE (NOT "emailVerified" AND "createdAt" <= now()-interval '7 days')
OR deletion_at <= now()-interval '14 days'`);
}

export async function requestDeletion(db: Pool, id: string) {
	return (
		(
			await db.query(
				`UPDATE vacation_auth."user" SET deletion_at=now()
WHERE id=$1 AND deletion_at IS NULL AND "emailVerified"`,
				[id],
			)
		).rowCount === 1
	);
}

export async function cancelDeletion(db: Pool, id: string) {
	return (
		(
			await db.query(
				`UPDATE vacation_auth."user" SET deletion_at=NULL
WHERE id=$1 AND deletion_at > now()-interval '14 days'`,
				[id],
			)
		).rowCount === 1
	);
}
