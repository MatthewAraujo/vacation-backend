import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function explore(page: Page) {
	await page.goto("/");
	await expect(page.getByText("21 registros em 21 lugares")).toBeAttached();
}
async function audit(page: Page) {
	const results = await new AxeBuilder({ page })
		.withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
		.analyze();
	expect(results.violations.map((v) => [v.id, v.nodes[0].target])).toEqual([]);
}
test("desktop, filter, keyboard, credit and focus return", async ({ page }) => {
	await explore(page);
	await audit(page);
	// As categorias principais ficam em botões sobre o mapa, como no canvas.
	await page.getByRole("button", { name: "Praias" }).click();
	await expect(page.getByRole("button", { name: "Praias" })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await expect(page.locator(".card")).toHaveCount(1);
	const beach = page.locator(".card");
	await beach.focus();
	await page.keyboard.press("Enter");
	await expect(page.locator("dialog h2")).toHaveText("Praia de Copacabana");
	await expect(page.locator("dialog .credit")).toContainText("bisonlux");
	await audit(page);
	await page.keyboard.press("Escape");
	await expect(beach).toBeFocused();
	await page.getByRole("button", { name: "Praias" }).click();
	await expect(page.locator(".card")).toHaveCount(20);
});
test("Rio search and zoom preserve the map while opening a place", async ({
	page,
}) => {
	await explore(page);
	await page.keyboard.press("/");
	const search = page.locator("header").getByRole("combobox");
	await expect(search).toBeFocused();
	await search.fill("Rio de Janeiro");
	await expect(page.getByRole("option").first()).toContainText(
		"Rio de Janeiro",
	);
	await search.press("ArrowDown");
	await search.press("Enter");
	await expect(page.locator(".card")).toHaveCount(4);
	await page.getByRole("button", { name: "Aproximar" }).click();
	await expect(page.locator(".summary")).not.toContainText("Carregando");
	await page.locator(".card").first().click();
	await expect(page.getByRole("dialog").locator("h2")).toBeVisible();
	await page.getByRole("button", { name: "Ver no mapa" }).click();
	await expect(page.locator("dialog")).toHaveCount(0);
	await page.getByRole("button", { name: "Mundo", exact: true }).click();
	await expect(page.locator(".card")).toHaveCount(20);
});
test("mobile map, group, gallery and scroll restoration", async ({ page }) => {
	// A demonstração tem 21 lugares, abaixo do limite de 60, e o servidor não agrupa.
	// O agrupamento da API está em api/test/integration/grouping.spec.ts. Aqui o mapa
	// recebe um grupo simulado para exercitar a navegação do grupo na interface.
	await page.route("**/api/exploration/map?*", async (route) => {
		const response = await route.fetch();
		const { markers } = await response.json();
		const [a, b, ...rest] = markers;
		await route.fulfill({
			response,
			json: {
				markers: [
					{
						kind: "cluster",
						cell: "0:0",
						latitude: a.latitude,
						longitude: a.longitude,
						publicPostCount: (a.publicPostCount ?? 0) + (b.publicPostCount ?? 0),
						archivePlaceCount: [a, b].filter((m) => m.kind === "archive").length,
					},
					...rest,
				],
			},
		});
	});
	await page.route(/\/api\/exploration\/feed\?.*cell=/, (route) =>
		route.continue({ url: route.request().url().replace(/&cell=[^&]*/, "") }),
	);
	await page.setViewportSize({ width: 390, height: 820 });
	await explore(page);
	await audit(page);
	await page
		.locator('.pin-holder[data-cell]:not([data-cell=""])')
		.first()
		.click();
	await expect(page.locator("h1")).toHaveText("Neste grupo");
	await page.getByText("Toda a área").click();
	await expect(page.locator(".card")).toHaveCount(20);
	// A lista carrega 20 publicações por vez (Especificação 0.2).
	await page.getByRole("button", { name: "Carregar mais registros" }).click();
	await expect(page.locator(".card")).toHaveCount(21);
	await expect(page.getByText("21 registros em 21 lugares")).toBeAttached();
	await page.locator(".scroll").evaluate((e) => (e.scrollTop = 450));
	const scroll = await page.locator(".scroll").evaluate((e) => e.scrollTop);
	await page.getByText("Ver mapa", { exact: true }).click();
	await page.getByText("Galeria", { exact: true }).click();
	expect(await page.locator(".scroll").evaluate((e) => e.scrollTop)).toBe(
		scroll,
	);
	await audit(page);
});
test("direct URL, failed request and retry", async ({ page }) => {
	await page.goto("/#/places/amanha");
	await expect(page.locator("dialog h2")).toHaveText("Museu do Amanhã");
	await page.keyboard.press("Escape");
	await page.route(
		"**/api/exploration/map?*",
		(route) => route.fulfill({ status: 500, body: "{}" }),
		{ times: 1 },
	);
	await page.reload();
	await page.getByRole("button", { name: "Tentar novamente" }).click();
	await expect(page.locator(".card")).toHaveCount(20);
});
test("delayed results cannot replace a later filter", async ({ page }) => {
	await explore(page);
	await page.route(
		"**/api/exploration/feed?*categoryId=nature*",
		async (route) => {
			const response = await route.fetch();
			await new Promise((resolve) => setTimeout(resolve, 600));
			await route.fulfill({ response });
		},
	);
	const slow = page.waitForRequest(/feed.*categoryId=nature/);
	await page.getByRole("button", { name: "Natureza" }).click();
	await slow;
	await page.getByRole("button", { name: "Natureza" }).click();
	await page.getByRole("button", { name: "Praias" }).click();
	await expect(page.locator(".card")).toHaveCount(1);
	await page.waitForTimeout(700);
	await expect(page.locator(".card")).toHaveCount(1);
});
test("public post with a partial date, photos and a link back to its place", async ({
	page,
}) => {
	await page.route("**/api/posts/fixture", (route) =>
		route.fulfill({
			json: {
				id: "fixture",
				username: "teste",
				title: "Visita de teste",
				body: null,
				experienceDate: "2026-09",
				publishedAt: "2026-12-04T12:00:00Z",
				photos: [
					{ url: "/mark.svg", alt: "Primeira imagem de teste" },
					{ url: "/mark.svg", alt: "Segunda imagem de teste" },
				],
				place: {
					id: "amanha",
					name: "Museu do Amanhã",
					context: "Rio de Janeiro",
					latitude: -22.894,
					longitude: -43.179,
				},
			},
		}),
	);
	await page.goto("/#/posts/fixture");
	const dialog = page.getByRole("dialog");
	// Data parcial por extenso, como na linha Experiência do canvas.
	await expect(dialog.locator(".facts")).toContainText("Experiênciasetembro de 2026");
	await dialog.getByRole("button", { name: "Próxima foto" }).click();
	await expect(dialog.getByAltText("Segunda imagem de teste")).toBeVisible();
	await dialog.getByText("Museu do Amanhã").click();
	await expect(dialog.locator("h2")).toHaveText("Museu do Amanhã");
});
test("empty result is distinct from a transport error", async ({ page }) => {
	await explore(page);
	// Cafés não está entre os botões do mapa: fica no painel de filtros.
	await page.getByRole("button", { name: "Filtros" }).click();
	await page.getByRole("button", { name: "Cafés" }).click();
	await expect(page.getByText("Nenhum registro nesta área")).toBeVisible();
	await page.getByRole("button", { name: "Ver resultado" }).click();
	await expect(
		page.getByRole("button", { name: "Filtros", exact: true }),
	).toBeFocused();
	await page.getByText("Limpar filtros").click();
	await expect(page.locator(".card")).toHaveCount(20);
});
test("busca sem acentos combina nome e cidade a 390 px", async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await explore(page);
	const input = page.locator("header").getByRole("combobox");
	await input.fill("amanha rio");
	const match = page.getByRole("option", { name: /Museu do Amanhã/ });
	await expect(match).toContainText("Lugar · Rio de Janeiro");
	await input.press("ArrowUp");
	await expect(match).toHaveAttribute("aria-selected", "true");
	await input.press("Escape");
	await expect(input).toHaveAttribute("aria-expanded", "false");
	await input.press("ArrowDown");
	await input.press("Enter");
	await expect(page.locator("dialog h2")).toHaveText("Museu do Amanhã");
});
test("ano, até 3 registros e ordem mudam mapa e lista juntos", async ({
	page,
}) => {
	// Etapa 6. A demonstração só tem acervo: uma foto por lugar e nenhuma data.
	await explore(page);
	const pins = page.locator('.pin-holder[data-place]:not([data-place=""])');
	await expect(pins).toHaveCount(21);
	await page.getByRole("button", { name: "Filtros" }).click();
	const year = page.waitForRequest(/map\?.*year=2024/);
	await page.getByLabel("Ano da experiência").selectOption("2024");
	await year;
	await expect(page.getByText("Nenhum registro nesta área")).toBeVisible();
	await expect(pins).toHaveCount(0);
	await page.getByLabel("Ano da experiência").selectOption("");
	const few = page.waitForRequest(/feed\?.*few=true/);
	await page.getByLabel("Só lugares com até 3 registros").check();
	await few;
	await expect(page.getByText("21 registros em 21 lugares")).toBeAttached();
	await expect(pins).toHaveCount(21);
	await page.keyboard.press("Escape");
	await expect(
		page.getByRole("button", { name: "Filtros · até 3 registros" }),
	).toBeVisible();
	const saved = page.waitForRequest(/feed\?.*sort=saved/);
	await page.getByLabel("Ordenar por").selectOption("saved");
	await saved;
	await expect(page.locator(".card")).toHaveCount(20);
	await audit(page);
});

test("resumo da Wikipédia aparece separado, com link e licença", async ({
	page,
}) => {
	await page.route("**/api/places/amanha*", async (route) => {
		const response = await route.fetch();
		const body = await response.json();
		await route.fulfill({
			response,
			json: {
				...body,
				wikipedia: {
					title: "Museu do Amanhã",
					extract: "O Museu do Amanhã é um museu de ciências na Praça Mauá.",
					url: "https://pt.wikipedia.org/wiki/Museu_do_Amanh%C3%A3",
					license: "CC BY-SA 4.0",
				},
			},
		});
	});
	await page.goto("/#/places/amanha");
	const wiki = page.getByRole("region", { name: "Da Wikipédia" });
	await expect(wiki).toContainText("museu de ciências na Praça Mauá");
	await expect(
		wiki.getByRole("link", { name: "“Museu do Amanhã”, na Wikipédia" }),
	).toHaveAttribute("href", "https://pt.wikipedia.org/wiki/Museu_do_Amanh%C3%A3");
	await expect(wiki.getByRole("link", { name: "CC BY-SA 4.0" })).toHaveAttribute(
		"href",
		/creativecommons\.org\/licenses\/by-sa\/4\.0/,
	);
});
