import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";

export async function confirmAndLogin(
	page: Page,
	email: string,
	password: string,
) {
	await expect(page).toHaveURL("/conta/confirmar/");
	await openMailLink(page, email, "verify");
	await page.getByRole("button", { name: "Confirmar e-mail" }).click();
	await expect(page).toHaveURL("/conta/entrar/");
	await page.getByLabel("E-mail", { exact: true }).fill(email);
	await page.getByLabel("Senha atual").fill(password);
	await page.getByRole("button", { name: "Entrar", exact: true }).click();
	await expect(page).toHaveURL("/");
}

export async function openMailLink(
	page: Page,
	email: string,
	flow: "verify" | "reset",
) {
	const inbox = process.env.VACATION_TEST_INBOX;
	if (!inbox)
		throw Error("Configure VACATION_TEST_INBOX para a demo e o Playwright.");

	let token = "";
	await expect
		.poll(
			async () => {
				token = await readFile(join(inbox, `${flow}-${email}`), "utf8").catch(
					() => "",
				);
				return token.length;
			},
			{ timeout: 8000 },
		)
		.toBeGreaterThan(0);
	await page.goto(
		(flow === "verify" ? "/conta/confirmar/?token=" : "/conta/senha/?token=") +
			encodeURIComponent(token),
	);
}
