import { safeReturn, termsVersion } from "./policy";

const escapeHtml = (value: string = "") =>
	value
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll(">", "&gt;")
		.replaceAll('"', "&quot;");
const style = `
*{box-sizing:border-box}body{background:#f3f6f5;color:#173b38;font:1rem/1.55 system-ui;margin:0}
main{width:min(100%,31rem);margin:5vh auto;padding:clamp(20px,5vw,40px);background:white;border-radius:22px;overflow-wrap:anywhere}
a{color:#05655e;text-underline-offset:3px}h1{font-size:1.7rem;line-height:1.2}
label,button,input:not([type=checkbox]),textarea{display:block;width:100%;font:inherit}
label{margin-top:16px;font-weight:600}input,textarea,button{border:1px solid #829794;border-radius:10px;padding:12px;margin-top:6px}
button{background:#08645d;color:white;cursor:pointer;margin:18px 0;font-weight:650}
:focus-visible{outline:3px solid #b04b00;outline-offset:3px}
[role=alert]{color:#962929}footer{border-top:1px solid #dde4e3;margin-top:26px;padding-top:18px}
.avatar{display:grid;place-items:center;border-radius:50%;width:64px;height:64px;background:#d2ece4;font-size:1.6rem}
`;
function page(title: string, body: string, status = 200) {
	return new Response(
		`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)} · Vacation</title><style>${style}</style><main><a href="/">← Explorar Vacation</a><h1>${escapeHtml(title)}</h1>${body}<footer><a href="/termos/">Termos de uso</a> · <a href="/privacidade/">Privacidade</a></footer></main></html>`,
		{
			status,
			headers: {
				"Content-Type": "text/html; charset=utf-8",
				"Cache-Control": "no-store",
				"Referrer-Policy": "origin",
				"Content-Security-Policy":
					"default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
			},
		},
	);
}
function redirect(to: string, reply?: Response) {
	const headers = new Headers({ location: to, "Cache-Control": "no-store" });
	for (const cookie of reply?.headers.getSetCookie() ?? [])
		headers.append("set-cookie", cookie);
	return new Response(null, { status: 303, headers });
}
const routes: Record<string, string[]> = {
	"/conta/entrar/": ["sign-in/email"],
	"/conta/criar/": ["sign-up/email"],
	"/conta/confirmar/": ["confirm-email", "send-verification-email"],
	"/conta/senha/": ["request-password-reset", "reset-password"],
	"/conta/perfil/": ["profile"],
	"/conta/": ["cancel-deletion", "change-email", "change-password", "sign-out"],
	"/conta/excluir/": ["delete-user"],
};
export async function accountPage(
	req: Request,
	origin: string,
	handle: (request: Request) => Promise<Response>,
) {
	const url = new URL(req.url),
		path = url.pathname;
	if (req.method !== "GET" && req.method !== "POST")
		return page("Método inválido", "", 405);
	if (path === "/termos/" || path === "/privacidade/") {
		const contact = process.env.VACATION_PRIVACY_CONTACT;
		const terms = path === "/termos/";
		const text = terms
			? `<h2>Participação no piloto</h2><p>Você pode explorar o conteúdo público sem conta. Para criar uma conta é preciso ter 18 anos e confirmar seu e-mail em até 7 dias. Entre para publicar ou interagir. Use apenas dados de teste durante o piloto. As contas de demonstração são temporárias.</p>
<h2>Seu perfil</h2><p>Escolha um nome que não se passe por outra pessoa ou pela equipe. Respeite a privacidade e os direitos de outras pessoas. Mantenha sua senha em segredo.</p>`
			: `<h2>O que fica público</h2><p>Qualquer visitante pode ver seu nome de usuário, nome exibido e bio. Evite incluir dados de contato nesses campos.</p>
<h2>Dados da conta</h2><p>Usamos seu e-mail para administrar a conta, confirmar alterações e recuperar o acesso. Guardamos uma representação protegida da senha, a versão e a data do aceite e o horário da confirmação do e-mail. Usamos a data de nascimento apenas para calcular a idade. Guardamos o instante da declaração. Contas sem confirmação são apagadas após 7 dias. Ao solicitar exclusão, seu perfil sai do ar e você tem 14 dias para cancelar antes da remoção definitiva. Um cookie mantém sua sessão por até 30 dias.</p>
<h2>Proteção do acesso</h2><p>Registramos o endereço de rede, o e-mail e o horário de tentativas de entrada para limitar falhas repetidas.</p><h2>Registros de acesso</h2><p>Como exige o Marco Civil da Internet, guardamos por 6 meses o endereço de rede, a data e a hora, a conta (quando há sessão) e a página ou função usada em cada acesso. O que você busca não entra nesse registro. Depois de 6 meses, ele é apagado, mesmo que a conta já tenha sido excluída.</p><p> Durante o piloto, use apenas endereços de teste. Mensagens de desenvolvimento podem aparecer no terminal local.</p>`;
		return page(
			terms ? "Termos de uso" : "Privacidade",
			`<strong>Rascunho provisório · ${termsVersion}</strong>${text}<h2>Acesso e exclusão de dados</h2><p>${contact ? `Mesmo sem conta, envie seu pedido de acesso ou exclusão para ${escapeHtml(contact)}` : "O canal de pedidos sem conta ainda precisa ser definido antes do lançamento."} Não envie senhas.</p><a href="/conta/">Consultar minha conta</a> · <a href="/conta/excluir/">Excluir minha conta</a>`,
		);
	}
	if (path === "/conta/disponibilidade.js")
		return new Response(
			`const field=document.querySelector('[name=username]'),hint=document.getElementById('availability');let timer;field.addEventListener('input',()=>{clearTimeout(timer);const value=field.value;hint.textContent='';if(value.length<3)return;timer=setTimeout(async()=>{try{const r=await fetch('/api/auth/availability?username='+encodeURIComponent(value));if(!r.ok)return;const data=await r.json();if(field.value===value)hint.textContent=data.available?'Nome disponível':'Escolha outro nome'}catch{}},300)})`,
			{ headers: { "Content-Type": "text/javascript" } },
		);
	const post = req.method === "POST";
	if (
		post &&
		(req.headers.get("origin") !== origin ||
			!req.headers
				.get("content-type")
				?.startsWith("application/x-www-form-urlencoded"))
	)
		return page("Origem inválida", "", 403);
	const call = (endpoint: string, data?: object) =>
		handle(
			new Request(`${origin}/auth/${endpoint}`, {
				method: data ? "POST" : "GET",
				headers: {
					"content-type": "application/json",
					origin,
					cookie: req.headers.get("cookie") ?? "",
				},
				body: data ? JSON.stringify(data) : undefined,
			}),
		);
	const me = await call("me");
	if (!me.ok) return page("Conta indisponível", "Tente novamente.", 503);
	const { user, pendingUntil, mail } = await me.json(),
		profile = user?.profile;
	if (path.startsWith("/@")) {
		if (!/^\/@[a-z0-9_%]+$/i.test(path))
			return page("Perfil não encontrado", "", 404);
		let slug: string;
		try {
			slug = decodeURIComponent(path.slice(2));
		} catch {
			return page("Perfil não encontrado", "", 404);
		}
		if (!/^[\p{L}\p{N}_]+$/u.test(slug))
			return page("Perfil não encontrado", "", 404);
		const result = await call(`profiles/${encodeURIComponent(slug)}`);
		if (!result.ok) return page("Perfil não encontrado", "", 404);
		const p = await result.json(),
			name = p.displayName || p.username;
		return page(
			name,
			`<span class="avatar" aria-hidden="true">${escapeHtml([...name][0].toUpperCase())}</span><p>@${escapeHtml(p.username)}</p><p>${escapeHtml(p.bio)}</p>${profile?.username === p.username ? '<a href="/conta/perfil/">Editar perfil</a>' : ""}<h2>Registros</h2><p>Nenhum registro para mostrar.</p>`,
		);
	}
	if (!routes[path]) return page("Página não encontrada", "", 404);
	if (pendingUntil && path.startsWith("/conta/") && path !== "/conta/")
		return redirect("/conta/");
	if (
		!user &&
		!pendingUntil &&
		["/conta/", "/conta/excluir/", "/conta/perfil/"].includes(path)
	)
		return redirect(`/conta/entrar/?next=${encodeURIComponent(path)}`);
	if (post && Number(req.headers.get("content-length")) > 16384)
		return page("Formulário muito grande", "", 413);
	const data = Object.fromEntries(
		new URLSearchParams(post ? await req.text() : ""),
	);
	const token = url.searchParams.get("token") ?? "";
	const next = safeReturn(url.searchParams.get("next") ?? "/");
	let problem = "",
		field = "";
	if (post) {
		if (!routes[path].includes(data.action))
			return page("Pedido inválido", "", 400);
		if (pendingUntil && !["cancel-deletion", "sign-out"].includes(data.action))
			return redirect("/conta/");
		const response = await call(data.action, data);
		if (response.ok) {
			const destination: Record<string, string> = {
				"sign-in/email": (await response.json()).pending ? "/conta/" : next,
				"cancel-deletion": "/conta/",
				"sign-up/email": "/conta/confirmar/",
				"confirm-email": "/conta/entrar/",
				"reset-password": "/conta/entrar/",
				profile: `/@${encodeURIComponent(data.username)}`,
				"delete-user": "/",
				"sign-out": "/",
				"change-password": "/conta/?saved=1",
				"change-email": "/conta/confirmar/",
				"send-verification-email": "/conta/confirmar/?sent=1",
				"request-password-reset": "/conta/senha/?sent=1",
			};
			return redirect(destination[data.action], response);
		}
		const code = (await response.json()).code;
		const messages: Record<string, string[]> = {
			AGE_REQUIRED: [
				"birthDate",
				"Informe uma data válida. É preciso ter pelo menos 18 anos.",
			],
			CONFIRM_REQUIRED: ["confirm", "Digite EXCLUIR para confirmar."],
			TERMS_REQUIRED: ["terms", "Aceite os termos para continuar."],
			REGISTRATION_CLOSED: [
				"email",
				"Cadastro fechado durante a preparação do piloto.",
			],
			VERIFY_FIRST: ["newEmail", "Confirme o e-mail atual antes da troca."],
			INVALID_TOKEN: ["token", "Link inválido ou vencido. Solicite outro."],
			WEAK_PASSWORD: [
				data.newPassword ? "newPassword" : "password",
				"Use pelo menos 12 caracteres e evite senhas comuns.",
			],
			INVALID_NAME: ["displayName", "Informe um nome de 1 a 50 caracteres."],
			INVALID_BIO: ["bio", "Use até 200 caracteres."],
			INVALID_PROFILE: [
				"username",
				"Confira o nome de usuário e os limites dos campos.",
			],
			USERNAME_TAKEN: ["username", "Escolha outro nome de usuário."],
			PASSWORD_REQUIRED: ["password", "Confira sua senha atual."],
			RATE_LIMITED: [
				"password",
				"Muitas tentativas. Aguarde antes de tentar novamente.",
			],
		};
		[field, problem] = messages[code] ?? [
			data.action === "change-email"
				? "newEmail"
				: data.currentPassword
					? "currentPassword"
					: data.token
						? "token"
						: data.password
							? "password"
							: "email",
			"Confira os dados ou solicite um novo link.",
		];
	}
	const error = (key: string) =>
		field === key ? `<span id="error" role="alert">${problem}</span>` : "";
	const input = (
		key: string,
		label: string,
		type = "text",
		value = "",
		attrs = "",
	) =>
		`<label>${label}<input required name="${key}" type="${type}" value="${escapeHtml(value)}" ${attrs} ${field === key ? 'aria-invalid="true" aria-describedby="error" autofocus' : ""}></label>${error(key)}`;
	const form = (action: string, fields: string, label: string) =>
		`<form method="post"><input type="hidden" name="action" value="${action}">${fields}<button>${label}</button></form>`;
	if (pendingUntil) {
		const date = new Date(pendingUntil).toLocaleString("pt-BR", {
			timeZone: "America/Sao_Paulo",
		});
		return page(
			"Exclusão agendada",
			`<p>Seu perfil está oculto. Você pode cancelar até ${escapeHtml(date)} (horário de Brasília).</p>` +
				(problem
					? '<p role="alert">O prazo terminou ou a solicitação mudou. Entre novamente.</p>'
					: form("cancel-deletion", "", "Cancelar exclusão")) +
				form("sign-out", "", "Sair"),
		);
	}
	const email = input("email", "E-mail", "email", data.email);
	const password = input(
		"password",
		"Senha atual",
		"password",
		"",
		"autocomplete=current-password",
	);
	const fresh = (key = "newPassword") =>
		input(
			key,
			"Nova senha · pelo menos 12 caracteres",
			"password",
			"",
			"minlength=12 maxlength=128 autocomplete=new-password",
		);
	const link = `<input type="hidden" name="token" value="${escapeHtml(token)}">${error("token")}`;
	const sent = url.searchParams.has("sent")
		? "<p role=status>Se houver conta, confira seu e-mail.</p>"
		: "";
	const username =
		input(
			"username",
			"Nome de usuário",
			"text",
			profile?.username ?? data.username,
			profile
				? "readonly"
				: "minlength=3 maxlength=20 pattern=[A-Za-z0-9_]{3,20}",
		) +
		'<small>De 3 a 20 letras sem acento, números ou sublinhados. O nome de usuário é fixo.</small><small id="availability"  role="status"></small><script src="/conta/disponibilidade.js"></script>';
	switch (path) {
		case "/conta/entrar/":
			return page(
				"Entrar",
				form("sign-in/email", email + password, "Entrar") +
					'<p><a href="/conta/confirmar/">Reenviar confirmação</a></p>' +
					'<a href="/conta/senha/">Esqueci minha senha</a> · <a href="/conta/criar/">Criar conta</a>',
			);
		case "/conta/criar/":
			return page(
				"Criar conta",
				form(
					"sign-up/email",
					email +
						username +
						fresh("password") +
						input(
							"birthDate",
							"Data de nascimento",
							"date",
							"",
							"autocomplete=bday",
						) +
						"<small>Cadastro a partir dos 18 anos. Não guardamos sua data de nascimento.</small>" +
						`<label><input required type="checkbox" name="terms" value="${termsVersion}"> Aceito os termos de uso</label>${error("terms")}`,
					"Criar conta",
				),
			);
		case "/conta/confirmar/":
			return page(
				"Confirmar e-mail",
				sent +
					(token
						? form("confirm-email", link, "Confirmar e-mail")
						: "<p>Confira sua caixa de entrada.</p>") +
					form("send-verification-email", email, "Reenviar link") +
					'<a href="/conta/entrar/">Entrar após confirmar</a>',
			);
		case "/conta/senha/":
			return page(
				"Recuperar senha",
				sent +
					(token
						? form("reset-password", link + fresh(), "Salvar senha")
						: "") +
					form("request-password-reset", email, "Enviar link"),
			);
		case "/conta/perfil/":
			return page(
				"Editar perfil",
				`${form(
					"profile",
					username +
						input(
							"displayName",
							"Nome exibido",
							"text",
							data.displayName ?? profile?.displayName,
							"maxlength=50",
						) +
						`<label>Bio<textarea name="bio" rows="4" maxlength="200">${escapeHtml(data.bio ?? profile?.bio)}</textarea></label>${error("bio")}`,
					"Salvar perfil",
				)}<a href="/conta/">Minha conta</a>`,
			);
		case "/conta/excluir/":
			return page(
				"Excluir conta",
				form(
					"delete-user",
					"<p>Seu perfil, publicações e fotos ficam ocultos agora e todas as sessões são encerradas. Entre em até 14 dias para cancelar. Depois disso, a conta, as fotos, as publicações e os salvos serão apagados. Lugares aceitos permanecem sem seu nome.</p>" +
						password +
						input("confirm", "Digite EXCLUIR"),
					"Excluir conta",
				),
			);
		default:
			return page(
				"Minha conta",
				`<p>${escapeHtml(user.email)}</p><a href="/conta/perfil/">Editar perfil</a>` +
					(url.searchParams.has("saved")
						? "<p role=status>Senha atualizada.</p>"
						: "") +
					form(
						"change-password",
						input("currentPassword", "Senha atual", "password") + fresh(),
						"Trocar senha",
					) +
					(mail
						? form(
								"change-email",
								input("newEmail", "Novo e-mail", "email") + password,
								"Trocar e-mail",
							)
						: "") +
					form("sign-out", "", "Sair") +
					'<a href="/conta/excluir/">Excluir conta</a>',
			);
	}
}
