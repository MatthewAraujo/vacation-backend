import { confirmAndLogin } from "./confirmation";
import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
test("local contributor publishes, reorders, saves, edits, reports and deletes", async ({
	page,
}) => {
	const name = "dev" + randomUUID().slice(0, 8),
		password = randomUUID();
	await page.goto("/");
	await page.getByRole("button", { name: "Publicar", exact: true }).click();
	await page.getByText("Criar conta com e-mail").click();
	await page
		.getByLabel("E-mail", { exact: true })
		.fill(name + "@example.invalid");
	await page.getByLabel("Identificador público").fill(name);
	await page.getByLabel("Data de nascimento").fill("1990-06-05");
	await page.getByRole("checkbox").check();
	await page.getByLabel("Senha", { exact: true }).fill(password);
	await page.getByRole("button", { name: "Criar conta", exact: true }).click();

	await confirmAndLogin(page, name + "@example.invalid", password);
	await page.getByText("@" + name, { exact: true }).click();
	await page.getByText("Salvar perfil").click();
	await expect(page.getByText("Perfil salvo.")).toBeVisible();
	await page.keyboard.press("Escape");
	await page.getByRole("button", { name: "Publicar", exact: true }).click();
	await page.getByLabel("Buscar lugar").fill("Copacabana");
	await page.locator(".entry").first().click();
	const file = "../api/db/archive/photos/copacabana.jpg";
	await page.locator("input[type=file]").setInputFiles([file, file]);
	await page.getByLabel("Descrição da foto 2").fill("Vista da praia");
	await page.getByLabel("Mover para trás").last().click();
	await page.getByLabel("Título").fill(name);
	await page.getByLabel("Data da experiência").fill("2025-09");
	async function publish(label: string) {
		await page.getByRole("button", { name: "Conferir publicação" }).click();
		await page.getByRole("checkbox").check();
		await page.getByRole("button", { name: label }).click();
	}
	await publish("Publicar experiência");
	await expect(page.locator("dialog h2")).toHaveText(name);
	const image = page.locator("dialog .slider img");
	await expect(image).toHaveAttribute("alt", "Vista da praia");
	const url = await image.getAttribute("src");
	expect((await page.request.get(url!)).status()).toBe(200);
	await page.getByRole("button", { name: "Salvar", exact: true }).click();
	await expect(
		page.getByRole("button", { name: "Salvo", exact: true }),
	).toBeVisible();
	await page.getByText("Editar", { exact: true }).click();
	await page.getByLabel("Relato").fill("Um dia na praia");
	await publish("Salvar alterações");
	await expect(page.getByText("Um dia na praia")).toBeVisible();
	await page.getByRole("button", { name: "Denunciar" }).click();
	await page.getByLabel("Motivo da denúncia").fill("Teste de revisão");
	await page.getByText("Enviar para revisão").click();
	await expect(
		page.getByText("Enviado para revisão.", { exact: false }),
	).toBeVisible();
	await page.keyboard.press("Escape");
	page.on("dialog", (d) => d.accept());
	await page.getByRole("button", { name: "Excluir", exact: true }).click();
	await expect(page.locator("dialog h2")).toHaveText("Praia de Copacabana");
	expect((await page.request.get(url!)).status()).toBe(404);
	// Etapa 6: o lugar salvo aparece depois no mapa dos salvos.
	await page.getByRole("button", { name: "Salvar", exact: true }).click();
	await expect(
		page.getByRole("button", { name: "Salvo", exact: true }),
	).toBeVisible();
	await page.keyboard.press("Escape");

	// RN-PLC-11: nome parecido a até 50 m avisa, e quem sugere pode enviar mesmo assim.
	await page.getByRole("button", { name: "Publicar", exact: true }).click();
	await page.getByRole("button", { name: "Sugerir lugar novo" }).click();
	await page.getByLabel("Nome do lugar").fill("Praia de Copacabána");
	await page.getByLabel("Cidade, região ou país").fill("Rio de Janeiro");
	await page.getByLabel("Latitude").fill("-22.9721");
	await page.getByLabel("Longitude").fill("-43.1801");
	await page.getByLabel("Justificativa").fill("Teste de duplicado");
	await page.getByRole("button", { name: "Enviar para revisão" }).click();
	const duplicate = page.getByRole("alert").filter({ hasText: "nome parecido" });
	await expect(duplicate).toContainText("Praia de Copacabana");
	await page.getByRole("button", { name: "Enviar mesmo assim" }).click();
	// MAT-72: o lugar pendente fica escolhido e só o autor vê a publicação nele.
	await expect(page.getByText("Lugar aguardando aprovação.")).toBeVisible();
	await page.locator("input[type=file]").setInputFiles([file]);
	await page.getByLabel("Título").fill(name + " pendente");
	await publish("Publicar experiência");
	await expect(page.getByText("Publicação guardada.", { exact: false })).toBeVisible();
	await page.keyboard.press("Escape");
	await page.getByRole("button", { name: "Salvos e contribuições" }).click();
	// Etapa 6: o lugar salvo aparece no mapa dos salvos.
	await expect(page.getByRole("img", { name: "Mapa com 1 lugar salvo" })).toBeVisible();
	await expect(page.locator(".saved-map path.leaflet-interactive")).toHaveCount(1);
	await page.getByRole("button", { name: "Publicações", exact: true }).click();
	const waiting = page.getByRole("button", {
		name: name + " pendente · aguardando aprovação do lugar",
	});
	await expect(waiting).toBeVisible();
	await waiting.click();
	await expect(page.getByText("Lugar aguardando aprovação.")).toBeVisible();
	await expect(page.locator("dialog .pics img")).toHaveCount(1);
	await page.keyboard.press("Escape");
	await page.getByText("@" + name, { exact: true }).click();
	await page.getByText("Excluir conta", { exact: true }).click();
	await page.getByLabel("Senha atual", { exact: false }).fill(password);
	await page.getByLabel("Digite EXCLUIR", { exact: false }).fill("EXCLUIR");
	await page.getByRole("button", { name: "Excluir conta" }).click();
	await expect(
		page.getByRole("button", { name: "Entrar", exact: true }),
	).toBeVisible();
});
