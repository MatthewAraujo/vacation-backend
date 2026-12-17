// Etapa 7 · Moderação no navegador: remover com a regra, o autor ver a regra na Minha
// área, desfazer, e marcar área sensível. As regras de quem vê o quê estão na API
// (api/test/integration/moderation.spec.ts).
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";
import { confirmAndLogin } from "./confirmation";

function sql(command: string, value: string) {
	const socket = process.env.VACATION_SOCKET;
	if (!socket?.match(/^\/tmp\/vacation-\w+\/socket$/))
		throw Error("Use o banco descartável de scripts/db-test.sh.");
	// O psql só troca :'value' no texto lido da entrada, não em -c.
	execFileSync(
		"psql",
		[
			"-h",
			socket,
			"-U",
			"postgres",
			"-d",
			"vacation_test",
			"-v",
			"ON_ERROR_STOP=1",
			"-v",
			`value=${value}`,
		],
		{ input: command },
	);
}

test("moderador remove com a regra, o autor vê a regra e a decisão é desfeita", async ({
	page,
}) => {
	const name = "mod" + randomUUID().slice(0, 8),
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
	await page
		.locator("input[type=file]")
		.setInputFiles(["../api/db/archive/photos/copacabana.jpg"]);
	await page.getByLabel("Título").fill(name);
	await page.getByRole("button", { name: "Conferir publicação" }).click();
	await page.getByRole("checkbox").check();
	await page.getByRole("button", { name: "Publicar experiência" }).click();
	await expect(page.locator("dialog h2")).toHaveText(name);
	const postUrl = page.url();
	await page.getByRole("button", { name: "Denunciar" }).click();
	await page.getByLabel("Motivo da denúncia").fill("Denúncia " + name);
	await page.getByText("Enviar para revisão").click();
	await expect(
		page.getByText("Enviado para revisão.", { exact: false }),
	).toBeVisible();
	await page.keyboard.press("Escape");
	await page.keyboard.press("Escape");
	await expect(page.locator("dialog[open]")).toHaveCount(0);

	sql(
		"INSERT INTO vacation.moderator SELECT id FROM vacation.profile_public WHERE username=:'value'",
		name,
	);
	await page.getByRole("button", { name: "Salvos e contribuições" }).click();
	await page.getByRole("button", { name: "Moderação", exact: true }).click();
	// A fila pode ter denúncias de outros cenários: esta é a do motivo único.
	const item = page
		.locator("section")
		.filter({ has: page.getByText("Denúncia " + name, { exact: true }) });
	const remove = item.getByRole("button", { name: "Remover", exact: true });
	// Sem regra escolhida, remover fica desativado.
	await expect(remove).toBeDisabled();
	await item.getByLabel("Regra descumprida").selectOption({
		label: "Propaganda ou spam",
	});
	await remove.click();
	await expect(item).toHaveCount(0);
	await expect(
		page.getByText("Removida: " + name + " · Propaganda ou spam", {
			exact: false,
		}),
	).toBeVisible();

	// O autor (aqui, a mesma pessoa) vê a regra na Minha área.
	await page.getByRole("button", { name: "Publicações", exact: true }).click();
	await expect(
		page.getByRole("button", { name: name + " · removida: Propaganda ou spam" }),
	).toBeDisabled();
	await expect(page.getByRole("note")).toContainText(
		"Regra descumprida: Propaganda ou spam.",
	);
	await page.keyboard.press("Escape");
	await page.goto(postUrl);
	await expect(page.getByText("Conteúdo indisponível.")).toBeVisible();
	await page.keyboard.press("Escape");

	// Desfazer devolve a publicação e a denúncia à fila.
	await page.getByRole("button", { name: "Salvos e contribuições" }).click();
	await page.getByRole("button", { name: "Moderação", exact: true }).click();
	await page.getByRole("button", { name: "Desfazer: Removida " + name }).click();
	await expect(page.getByText("Desfeita")).toBeVisible();
	await expect(item).toHaveCount(1);
	await item.getByRole("button", { name: "Arquivar" }).click();
	await expect(item).toHaveCount(0);
	await page.keyboard.press("Escape");
	await page.goto(postUrl);
	await expect(page.locator("dialog h2")).toHaveText(name);

	// Área sensível: só o moderador vê o ponto exato.
	await page.getByRole("dialog").getByText("Praia de Copacabana").click();
	await page.getByRole("button", { name: "Marcar como área sensível" }).click();
	await expect(
		page.getByText("Ponto exato, só para moderadores", { exact: false }),
	).toBeVisible();
	await page.getByRole("button", { name: "Desmarcar área sensível" }).click();
	await expect(
		page.getByRole("button", { name: "Marcar como área sensível" }),
	).toBeVisible();

	// Limpeza: a publicação sai para não mudar a contagem dos outros cenários.
	await page.goto(postUrl);
	page.on("dialog", (d) => d.accept());
	await page.getByRole("button", { name: "Excluir", exact: true }).click();
	await expect(page.locator("dialog h2")).toHaveText("Praia de Copacabana");
});
