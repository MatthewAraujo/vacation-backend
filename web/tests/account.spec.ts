import { confirmAndLogin, openMailLink } from "./confirmation";
import { randomBytes } from "node:crypto";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("registers, edits a public profile, restores session and signs out", async ({
	page,
}) => {
	const key = randomBytes(7).toString("hex");
	const email = key + "@example.invalid";
	const password = randomBytes(24).toString("hex");
	await page.goto("/");
	const dialog = page.getByRole("dialog");
	const signIn = page.getByRole("button", { name: "Entrar", exact: true });
	await signIn.click();
	await dialog.getByText("Criar conta com e-mail").click();
	await dialog.getByLabel("E-mail").fill(email);
	await dialog.getByLabel("Identificador público").fill(key);
	await dialog.getByLabel("Data de nascimento").fill("1990-06-05");
	await dialog.getByRole("checkbox").check();
	await dialog.getByLabel("Senha").fill(password);
	await dialog
		.getByRole("button", { name: "Criar conta", exact: true })
		.click();

	await confirmAndLogin(page, email, password);
	await page.getByText("@" + key, { exact: true }).click();
	await dialog.getByLabel(/Nome de exibição/).fill("Nome público");
	await dialog.getByText("Salvar perfil").click();
	await expect(dialog.getByRole("status")).toHaveText("Perfil salvo.");
	await page.reload();
	await page.getByText("@" + key).click();
	await expect(dialog.getByLabel(/Nome de exibição/)).toHaveValue(
		"Nome público",
	);
	await dialog.getByText("Sair da conta").click();
	await expect(dialog).toHaveCount(0);
	await signIn.click();
	await dialog.getByLabel("E-mail").fill(email);
	await dialog.getByLabel("Senha").fill(password);
	await dialog.getByRole("button", { name: "Entrar", exact: true }).click();
	await expect(dialog).toHaveCount(0);
	await page.getByText("@" + key).click();
	await dialog.getByText("Sair da conta").click();
	await expect(signIn).toBeVisible();
	await page.goto("/#/profiles/" + key);
	await expect(dialog.locator("h2")).toHaveText("Nome público");
	await expect(dialog).not.toContainText(email);
});
test("mobile sign-in can be dismissed without losing exploration", async ({
	page,
}) => {
	await page.setViewportSize({ width: 375, height: 740 });
	await page.goto("/");
	await page.getByText("Galeria", { exact: true }).click();
	await expect(page.locator(".card")).toHaveCount(20);
	await page.getByRole("button", { name: "Entrar" }).click();
	await expect(page.getByRole("dialog")).toBeVisible();
	const results = await new AxeBuilder({ page })
		.withTags(["wcag2a", "wcag2aa"])
		.analyze();
	expect(results.violations.map((v) => v.id)).toEqual([]);
	await page.keyboard.press("Escape");
	await expect(page.locator(".card").first()).toBeVisible();
});
test("account forms work without JavaScript at 390px", async ({
	browser,
	baseURL,
}) => {
	const context = await browser.newContext({
		baseURL,
		javaScriptEnabled: false,
		viewport: { width: 390, height: 844 },
	});
	try {
		const page = await context.newPage();
		const username = "m" + randomBytes(6).toString("hex");
		await page.goto("/conta/criar/");
		await page.getByLabel("E-mail").fill(username + "@example.invalid");
		await page.getByLabel("Nome de usuário").fill(username);
		const pass = randomBytes(20).toString("hex");
		await page.getByLabel(/Nova senha/).fill(pass);
		await page.getByLabel("Data de nascimento").fill("1990-06-05");
		await page.getByRole("checkbox").check();
		await page.getByRole("button", { name: "Criar conta" }).click();
		await confirmAndLogin(page, username + "@example.invalid", pass);
		await page.goto("/conta/perfil/");
		await page.getByLabel("Nome exibido").fill("Maria");
		await page.getByLabel("Bio").fill("<b>Rio</b>");
		await page.getByRole("button", { name: "Salvar perfil" }).click();
		await expect(page).toHaveURL("/@" + username);
		await expect(page.getByText("<b>Rio</b>")).toBeVisible();
		await expect(page.getByText("Editar perfil")).toBeVisible();
		expect(
			await page.locator("main").evaluate((el) => el.scrollWidth),
		).toBeLessThanOrEqual(390);
		await page.goto("/conta/excluir/");
		await page.getByLabel("Senha atual").fill(pass);
		await page.getByLabel("Digite EXCLUIR").fill("EXCLUIR");
		await page.getByRole("button", { name: "Excluir conta" }).click();
		await expect(page).toHaveURL("/");
		expect((await page.goto("/@" + username))?.status()).toBe(404);
		await page.goto("/conta/entrar/");
		await page
			.getByLabel("E-mail", { exact: true })
			.fill(username + "@example.invalid");
		await page.getByLabel("Senha atual").fill(pass);
		await page.getByRole("button", { name: "Entrar", exact: true }).click();
		await page.getByRole("button", { name: "Cancelar exclusão" }).click();
		await expect(
			page.getByRole("heading", { name: "Minha conta" }),
		).toBeVisible();
		await page.goto("/@" + username);
		await context.clearCookies();
		await page.reload();
		await expect(page.getByText("Editar perfil")).toHaveCount(0);
	} finally {
		await context.close();
	}
});

test("recupera a senha no celular e encerra a sessão anterior", async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	const name = "r" + randomBytes(5).toString("hex"),
		email = name + "@example.invalid",
		password = randomBytes(18).toString("hex");
	await page.goto("/conta/criar/");
	await page.getByLabel("E-mail").fill(email);
	await page.getByLabel("Nome de usuário").fill(name);
	await page.getByLabel(/Nova senha/).fill(password);
	await page.getByLabel("Data de nascimento").fill("1990-06-05");
	await page.getByRole("checkbox").check();
	await page.getByRole("button", { name: "Criar conta" }).click();
	await confirmAndLogin(page, email, password);
	await page.goto("/conta/senha/");
	await page.getByLabel("E-mail").fill(email);
	await page.getByRole("button", { name: "Enviar link" }).click();
	await expect(page.getByRole("status")).toBeVisible();
	await openMailLink(page, email, "reset");
	const replacement = randomBytes(18).toString("hex");
	await page.getByLabel(/Nova senha/).fill(replacement);
	await page.getByRole("button", { name: "Salvar senha" }).click();
	await expect(page).toHaveURL("/conta/entrar/");
	await page.goto("/conta/");
	await expect(page).toHaveURL(/conta\/entrar\/\?next=/);
	await page.getByLabel("E-mail", { exact: true }).fill(email);
	await page.getByLabel("Senha atual").fill(replacement);
	await page.getByRole("button", { name: "Entrar", exact: true }).click();
	await expect(
		page.getByRole("heading", { name: "Minha conta" }),
	).toBeVisible();
});
