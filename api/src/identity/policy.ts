export const termsVersion = "2026-12-16-rascunho";
const reserved = new Set([
	"admin",
	"administrador",
	"suporte",
	"moderador",
	"vacation",
	"support",
	"moderator",
]);
export function validUsername(value: string) {
	return (
		/^[A-Za-z0-9_]{3,20}$/u.test(value) && !reserved.has(value.toLowerCase())
	);
}
export function strongPassword(value: unknown) {
	return (
		typeof value === "string" &&
		value.length >= 12 &&
		value.length <= 128 &&
		!"1234567890".repeat(14).includes(value) &&
		!/^(?:(?:password|senha|qwerty|admin|iloveyou|letmein|welcome|vacation|abc|asdf|football|monkey|dragon|senhaforte)[\d!@#$]*|(.{1,6})\1+)$/i.test(
			value,
		)
	);
}
export function safeReturn(path: string) {
	if (
		!path.startsWith("/") ||
		path.startsWith("//") ||
		path.includes("\\") ||
		[...path].some((c) => c.charCodeAt(0) < 32)
	)
		return "/";
	const normalized = new URL(path, "http://localhost").href.slice(
		"http://localhost".length,
	);
	return normalized.startsWith("//") ? "/" : normalized;
}

export function isAdult(value: unknown, now = new Date()) {
	if (
		typeof value !== "string" ||
		!/^\d{4}-\d\d-\d\d$/.test(value) ||
		value.startsWith("0000")
	)
		return false;
	const date = new Date(`${value}T00:00:00Z`);
	if (
		!Number.isFinite(date.getTime()) ||
		date.toISOString().slice(0, 10) !== value
	)
		return false;
	const today = new Intl.DateTimeFormat("sv-SE", {
		timeZone: "America/Sao_Paulo",
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).format(now);
	return value <= String(Number(today.slice(0, 4)) - 18) + today.slice(4);
}
