import { createTransport } from "nodemailer";

const subjects = {
	verify: "Confirme seu e-mail",
	reset: "Escolha uma nova senha",
	existing:
		"Alguém tentou criar uma conta com seu e-mail. Se não foi você, ignore esta mensagem.",
	changed:
		"O e-mail da sua conta foi alterado. Se não foi você, procure o suporte.",
};
export type Delivery = (
	email: string,
	flow: keyof typeof subjects,
	token: string,
) => Promise<void>;
export function mailContent(
	origin: string,
	flow: keyof typeof subjects,
	token: string,
) {
	const subject = subjects[flow];
	const route = flow === "verify" ? "confirmar" : "senha";
	return {
		subject: `Vacation · ${subject}`,
		text: token
			? `${subject}\n${origin}/conta/${route}/?token=${encodeURIComponent(token)}\nSe você não solicitou, ignore este e-mail.`
			: subject,
	};
}
export function mailer(origin: string): Delivery | undefined {
	const url = process.env.VACATION_SMTP_URL,
		from = process.env.VACATION_MAIL_FROM;
	if (!url || !from) return;
	const transport = createTransport(url);
	return async (to, flow, token) => {
		await transport.sendMail({ from, to, ...mailContent(origin, flow, token) });
	};
}
