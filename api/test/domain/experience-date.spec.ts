import { describe, expect, it } from "vitest";
import { checkExperienceDate, today } from "../../src/posts/experience-date";

// 16/12/2026 às 23h30 em Brasília = 17/12 02h30 UTC.
const lateNight = new Date("2026-12-17T02:30:00Z");
const ok = (d: string) => checkExperienceDate(d, lateNight).ok;

describe("Data da experiência (P04, MAT-73)", () => {
	it("usa o calendário de Brasília", () => {
		expect(today(lateNight)).toBe("2026-12-16");
	});

	it("aceita o passado e o período em curso", () => {
		expect(ok("2025")).toBe(true);
		expect(ok("2026")).toBe(true);
		expect(ok("2026-12")).toBe(true);
		expect(ok("2026-12-16")).toBe(true);
		expect(ok("2026-09")).toBe(true);
	});

	it("recusa período inteiramente no futuro", () => {
		expect(ok("2027")).toBe(false);
		expect(ok("2027-01")).toBe(false);
		// Já é dia 17 em UTC, mas ainda dia 16 em Brasília.
		expect(ok("2026-12-17")).toBe(false);
		expect(checkExperienceDate("2027-01", lateNight)).toEqual({
			ok: false,
			reason: "A data da experiência não pode estar no futuro.",
		});
	});

	it("recusa datas mal formadas", () => {
		for (const d of ["0000", "2026-13", "2026-02-30", "26-01", "2026-1"])
			expect(ok(d)).toBe(false);
	});
});
