// Data da experiência: ano, mês e ano ou dia completo (D4b).
// Período inteiramente no futuro é recusado; o ano ou mês em curso vale (MAT-73).
// "Hoje" é o calendário de Brasília, onde o app é lançado.
export function today(now = new Date()) {
	return new Intl.DateTimeFormat("en-CA", {
		timeZone: "America/Sao_Paulo",
	}).format(now);
}

export type DateCheck = { ok: true } | { ok: false; reason: string };

export function checkExperienceDate(date: string, now = new Date()): DateCheck {
	if (!/^\d{4}(-\d\d(-\d\d)?)?$/.test(date) || date.startsWith("0000"))
		return { ok: false, reason: "Data inválida." };
	// Início do período informado.
	const start = date + ({ 4: "-01-01", 7: "-01" }[date.length] ?? "");
	const parsed = new Date(`${start}T00:00:00Z`);
	if (
		!Number.isFinite(parsed.getTime()) ||
		parsed.toISOString().slice(0, 10) !== start
	)
		return { ok: false, reason: "Data inválida." };
	if (start > today(now))
		return {
			ok: false,
			reason: "A data da experiência não pode estar no futuro.",
		};
	return { ok: true };
}
