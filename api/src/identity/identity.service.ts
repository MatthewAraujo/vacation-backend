import { AsyncLocalStorage } from "node:async_hooks";
import { randomBytes } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { Injectable, type OnModuleDestroy } from "@nestjs/common";
import { Pool } from "pg";
import { AccessLog } from "../core/access/access-log";
import { clientIp, trustedHops } from "../core/access/client-ip";
import { cancelDeletion, requestDeletion } from "./lifecycle";
import type { Delivery } from "./mail";
import { accountPage } from "./pages";
import { isAdult, strongPassword, termsVersion, validUsername } from "./policy";
import { enqueue, reserveAttempt } from "./queue";

const reply = (body: unknown, status = 200) =>
	Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const error = (code: string, status: number) => reply({ code }, status);

@Injectable()
export class IdentityService implements OnModuleDestroy {
	private pool?: Pool;
	delivery?: Delivery;
	// Proxies confiáveis na frente da API e registro de acesso (MAT-77).
	readonly hops = trustedHops();
	readonly access = new AccessLog(() => this.pool, this.hops);
	session: (cookie: string) => Promise<string | undefined> = async () =>
		undefined;
	get database() {
		return this.pool;
	}

	async onModuleDestroy() {
		await this.access.flush();
		await this.pool?.end();
	}

	async middleware() {
		const socket = process.env.VACATION_SOCKET;
		const url = process.env.VACATION_DATABASE_URL;
		const secret = process.env.VACATION_AUTH_SECRET;
		const origin = new URL(
			process.env.VACATION_WEB_ORIGIN ?? "http://127.0.0.1:5261",
		).origin;
		const google = false;
		const { toNodeHandler } = await import("better-auth/node");
		if (!socket && (!url || !secret))
			return toNodeHandler(async (req) =>
				new URL(req.url).pathname.startsWith("/auth/")
					? error("NOT_CONFIGURED", 503)
					: accountPage(req, origin, async () => error("NOT_CONFIGURED", 503)),
			);
		const db = new Pool({
			...(socket
				? { host: socket, user: "postgres", database: "vacation_test" }
				: { connectionString: url }),
			options: "-c search_path=vacation_auth,public",
			max: 3,
			statement_timeout: 8000,
			connectionTimeoutMillis: 3000,
		});
		this.pool = db;
		const { betterAuth } = await import("better-auth");
		const deliver = this.delivery ?? enqueue(db);
		const clients = new AsyncLocalStorage<string>();
		const auth = betterAuth({
			database: db,
			baseURL: origin,
			basePath: "/api/auth",
			secret: secret ?? randomBytes(48).toString("base64url"),
			trustedOrigins: [origin],
			session: { expiresIn: 30 * 86400 },
			user: {
				changeEmail: { enabled: true },
				additionalFields: {
					deletion_at: { type: "date", required: false, input: false },
					terms_version: { type: "string", required: false },
					terms_at: { type: "date", required: false },
				},
			},
			emailVerification: {
				expiresIn: 259200,
				autoSignInAfterVerification: false,
				sendOnSignUp: true,
				sendVerificationEmail: async ({ user, token }) =>
					deliver(user.email, "verify", token),
			},
			emailAndPassword: {
				enabled: true,
				autoSignIn: false,
				requireEmailVerification: true,
				minPasswordLength: 12,
				resetPasswordTokenExpiresIn: 3600,
				onExistingUserSignUp: async ({ user }) =>
					deliver(user.email, "existing", ""),
				revokeSessionsOnPasswordReset: true,
				sendResetPassword: async ({ user, token }) =>
					deliver(user.email, "reset", token),
			},
			account: { accountLinking: { enabled: false } },
			advanced: {
				cookiePrefix: `vacation${new URL(origin).port}`,
				ipAddress: { disableIpTracking: true },
			},
			rateLimit: { enabled: true, storage: "memory" },
			logger: { disabled: true },
		});
		this.session = async (cookie) => {
			const current = await auth.api.getSession({
				headers: new Headers({ cookie }),
			});
			if (!current?.user.emailVerified || current.user.deletion_at)
				return undefined;
			return current?.user.id;
		};
		async function handle(request: Request) {
			const path = new URL(request.url).pathname.slice("/auth".length);
			const method = request.method;
			const headers = request.headers;
			if (method === "POST" && Number(headers.get("content-length")) > 16384)
				return error("TOO_LARGE", 413);
			if (
				method === "POST" &&
				(headers.get("origin") !== origin ||
					!/^application\/json(?:;|$)/i.test(headers.get("content-type") ?? ""))
			)
				return error("INVALID_ORIGIN", 403);
			if (method === "GET" && path === "/availability") {
				const name = (new URL(request.url).searchParams.get("username") ?? "")
					.trim()
					.normalize("NFC");
				return reply({
					available:
						validUsername(name) &&
						!(
							await db.query(
								"SELECT 1 FROM vacation.profile_public WHERE lower(username)=lower($1)",
								[name],
							)
						).rowCount,
				});
			}
			if (method === "GET" && path === "/me") {
				const session = await auth.api.getSession({ headers });
				if (!session?.user.emailVerified)
					return reply({ google, mail: true, user: null });
				if (session.user.deletion_at) {
					const deadline =
						new Date(session.user.deletion_at).getTime() + 14 * 86400000;
					return reply({
						google,
						mail: true,
						user: null,
						pendingUntil:
							deadline > Date.now() ? new Date(deadline).toISOString() : null,
					});
				}
				const result = await db.query(
					'SELECT username,display_name AS "displayName",bio FROM vacation.profile_public WHERE id=$1',
					[session.user.id],
				);
				return reply({
					google,
					mail: true,
					user: {
						email: session.user.email,
						verified: session.user.emailVerified,
						profile: result.rows[0] ?? null,
					},
				});
			}
			if (method === "GET" && path.startsWith("/profiles/")) {
				const username = decodeURIComponent(
					path.slice("/profiles/".length),
				).normalize("NFC");
				const { rows } = await db.query(
					'SELECT username,display_name AS "displayName",bio FROM vacation.visible_profile WHERE lower(username)=lower($1)',
					[username],
				);
				if (!rows[0]) return error("NOT_FOUND", 404);
				if (new URL(request.url).searchParams.get("posts") === "1") {
					const posts = await db.query(
						`SELECT p.id,coalesce(p.title,l.name) AS name FROM vacation.public_post p JOIN vacation.place l ON p.place_id=l.id WHERE p.username=$1 ORDER BY p.published_at DESC,p.id LIMIT 50`,
						[rows[0].username],
					);
					return reply({ ...rows[0], posts: posts.rows });
				}
				return reply(rows[0]);
			}
			if (method === "POST" && path === "/profile") {
				const session = await auth.api.getSession({ headers });
				if (!session?.user.emailVerified || session.user.deletion_at)
					return error("UNAUTHORIZED", 401);
				const data = await request.json().catch(() => null);
				const username =
					typeof data?.username === "string" ? data.username.trim() : "";
				const displayName =
					typeof data?.displayName === "string" ? data.displayName.trim() : "";
				const bio = typeof data?.bio === "string" ? data.bio.trim() : "";
				if (
					!displayName ||
					[...displayName].length > 50 ||
					displayName.includes("\0")
				)
					return error("INVALID_NAME", 400);
				if (
					(data.bio !== undefined && typeof data.bio !== "string") ||
					[...bio].length > 200 ||
					bio.includes("\0")
				)
					return error("INVALID_BIO", 400);
				if (!validUsername(username.normalize("NFC")))
					return error("INVALID_PROFILE", 400);
				try {
					const { rows } = await db.query(
						`INSERT INTO vacation.profile_public (id,username,display_name,bio)
 VALUES ($1,$2,$3,coalesce($4,'')) ON CONFLICT (id) DO UPDATE SET display_name=EXCLUDED.display_name,bio=coalesce($4,profile_public.bio)
 WHERE profile_public.username=EXCLUDED.username RETURNING username,display_name AS "displayName",bio`,
						[
							session.user.id,
							username.normalize("NFC"),
							displayName,
							data.bio === undefined ? null : bio,
						],
					);
					return rows[0] ? reply(rows[0]) : error("USERNAME_LOCKED", 409);
				} catch (e) {
					if ((e as { code?: string }).code === "23505")
						return error("USERNAME_TAKEN", 409);
					throw e;
				}
			}
			if (method === "POST" && path === "/confirm-email") {
				const data = await request.json();
				if (typeof data?.token !== "string") return error("INVALID_INPUT", 400);
				try {
					await auth.api.verifyEmail({ query: { token: data.token } });
					return reply({ ok: true });
				} catch {
					return error("INVALID_TOKEN", 400);
				}
			}
			if (
				method !== "POST" ||
				![
					"/sign-up/email",
					"/sign-in/email",
					"/sign-out",
					"/change-password",
					"/change-email",
					"/delete-user",
					"/cancel-deletion",
					"/request-password-reset",
					"/reset-password",
					"/send-verification-email",
				].includes(path)
			)
				return error("NOT_FOUND", 404);
			const target = new URL(`${origin}/api/auth${path}`);
			let body: string | undefined;
			let attempt: string | undefined;
			{
				const data = await request.json().catch(() => null);
				if (!data) return error("INVALID_INPUT", 400);
				if (path === "/sign-up/email") {
					if (!socket) return error("REGISTRATION_CLOSED", 403);
					if (!isAdult(data.birthDate)) return error("AGE_REQUIRED", 400);
					if (
						typeof data.username !== "string" ||
						!validUsername(data.username.normalize("NFC"))
					)
						return error("INVALID_PROFILE", 400);
					if (
						(
							await db.query(
								"SELECT 1 FROM vacation.profile_public WHERE lower(username)=lower($1)",
								[data.username.normalize("NFC")],
							)
						).rowCount
					)
						return error("USERNAME_TAKEN", 409);
					if (data.terms !== termsVersion) return error("TERMS_REQUIRED", 400);
					if (!strongPassword(data.password))
						return error("WEAK_PASSWORD", 400);
				}
				if (
					(path === "/change-password" || path === "/reset-password") &&
					!strongPassword(data.newPassword)
				)
					return error("WEAK_PASSWORD", 400);
				if (path === "/sign-in/email") {
					if (typeof data.email !== "string" || data.email.length > 320)
						return error("INVALID_INPUT", 400);
					attempt = await reserveAttempt(
						db,
						data.email.trim().toLowerCase(),
						clients.getStore() ?? "local",
					);
					if (!attempt) return error("RATE_LIMITED", 429);
				}
				if (
					[
						"/change-email",
						"/change-password",
						"/delete-user",
						"/cancel-deletion",
					].includes(path)
				) {
					const current = await auth.api.getSession({ headers });
					if (!current?.user.emailVerified) return error("UNAUTHORIZED", 401);
					if (path === "/cancel-deletion") {
						if (
							!current.user.deletion_at ||
							!(await cancelDeletion(db, current.user.id))
						)
							return error("DELETION_EXPIRED", 403);
						return reply({ ok: true });
					}
					if (current.user.deletion_at) return error("DELETION_PENDING", 403);
					if (path !== "/change-password") {
						try {
							await auth.api.verifyPassword({
								headers,
								body: { password: data.password },
							});
						} catch {
							return error("PASSWORD_REQUIRED", 400);
						}
					}
					if (path === "/delete-user") {
						if (data.confirm !== "EXCLUIR")
							return error("CONFIRM_REQUIRED", 400);
						if (!(await requestDeletion(db, current.user.id)))
							return error("UNAUTHORIZED", 401);
						return reply({ ok: true });
					}
				}
				body = JSON.stringify(
					path === "/change-password"
						? {
								currentPassword: data.currentPassword,
								newPassword: data.newPassword,
								revokeOtherSessions: true,
							}
						: path === "/change-email"
							? { newEmail: data.newEmail }
							: path === "/reset-password"
								? { token: data.token, newPassword: data.newPassword }
								: path === "/request-password-reset" ||
										path === "/send-verification-email"
									? { email: data.email }
									: path === "/sign-out"
										? {}
										: {
												email: data.email,
												password: data.password,
												name:
													path === "/sign-up/email"
														? data.username.normalize("NFC")
														: "Vacation",
												...(path === "/sign-up/email"
													? {
															terms_version: termsVersion,
															terms_at: new Date(),
														}
													: {}),
											},
				);
			}
			const result = await auth.handler(
				new Request(target, { method, headers, body }),
			);
			if (attempt && result.ok)
				await db.query("DELETE FROM vacation_auth.attempt WHERE id=$1", [
					attempt,
				]);

			const response = await result.json().catch(() => null);
			const pending =
				path === "/sign-in/email" && result.ok && response?.user?.deletion_at;
			if (pending && new Date(pending).getTime() + 14 * 86400000 <= Date.now())
				return error("AUTH_FAILED", 401);
			const out = result.ok
				? reply(pending ? { ok: true, pending: true } : { ok: true })
				: error(
						result.status === 429 ? "RATE_LIMITED" : "AUTH_FAILED",
						result.status,
					);
			for (const cookie of result.headers.getSetCookie())
				out.headers.append("set-cookie", cookie);
			return out;
		}
		const node = toNodeHandler(async (request) => {
			try {
				if (!new URL(request.url).pathname.startsWith("/auth/"))
					return await accountPage(request, origin, handle);
				return await handle(request);
			} catch {
				return error("IDENTITY_UNAVAILABLE", 503);
			}
		});
		return (req: IncomingMessage, res: ServerResponse) =>
			clients.run(clientIp(req, this.hops), () => node(req, res));
	}
}
