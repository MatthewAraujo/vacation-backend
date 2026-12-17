import { useEffect, useState, useRef, type FormEvent } from "react";
import { UserRound, LogOut, ArrowRight } from "lucide-react";
import { Dialog } from "./details";
import "./account.css";

type AccountData = {
	pendingUntil?: string;

	mail: boolean;
	user: null | {
		email: string;
		verified: boolean;
		profile: null | {
			username: string;
			bio: string;
			displayName: string | null;
		};
	};
};
const errors: Record<string, string> = {
	AGE_REQUIRED: "Informe uma data válida. É preciso ter pelo menos 18 anos.",
	CONFIRM_REQUIRED: "Digite EXCLUIR para confirmar.",
	WEAK_PASSWORD: "Use pelo menos 12 caracteres e evite senhas comuns.",
	REGISTRATION_CLOSED: "Cadastro fechado durante a preparação do piloto.",
	PASSWORD_REQUIRED: "Digite sua senha para confirmar.",
	REAUTH: "Saia e entre novamente antes de excluir.",
	INVALID_TOKEN: "Link inválido ou expirado.",
	UNAUTHORIZED: "Sua sessão terminou. Entre novamente.",
	USERNAME_TAKEN: "Esse identificador já está em uso. Escolha outro.",
	INVALID_NAME: "Informe um nome de 1 a 50 caracteres.",
	INVALID_BIO: "Escreva até 200 caracteres na bio.",
	INVALID_PROFILE: "Confira o identificador e o nome de exibição.",
	RATE_LIMITED: "Aguarde um pouco antes de tentar de novo.",
	AUTH_FAILED:
		"Confira o e-mail e a senha. Se acabou de criar a conta, confirme seu e-mail antes de entrar.",
};
const fields: Record<string, string> = {
	AGE_REQUIRED: "birthDate",
	INVALID_PROFILE: "username",
	USERNAME_TAKEN: "username",
	INVALID_BIO: "bio",
	INVALID_NAME: "displayName",
	WEAK_PASSWORD: "password",
	PASSWORD_REQUIRED: "password",
	CONFIRM_REQUIRED: "confirm",
	TERMS_REQUIRED: "terms",
};
class FormError extends Error {
	constructor(
		public field: string,
		message: string,
	) {
		super(message);
	}
}
async function auth(path: string, body?: object) {
	const response = await fetch(
		"/api/auth/" + path,
		body
			? {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify(body),
				}
			: { cache: "no-store" },
	);
	const data = await response.json().catch(() => null);
	if (!response.ok || !data)
		throw new FormError(
			path === "reset-password" && data?.code === "WEAK_PASSWORD"
				? "newPassword"
				: (fields[data?.code] ?? ""),
			errors[data?.code] ?? "A conta está temporariamente indisponível.",
		);
	return data;
}
export function Account() {
	const [session, setSession] = useState<AccountData | null>(null);
	const [flow, setFlow] = useState(
		() => location.hash.match(/^#\/(verify|reset)\/([^/]+)$/)?.[1] ?? "",
	);
	const token = useRef(location.hash.split("/")[2]);
	const [open, setOpen] = useState(!!flow);
	const [candidate, setCandidate] = useState("");
	const [hint, setHint] = useState("");
	useEffect(() => {
		setHint("");
		if (candidate.length < 3) return;
		const controller = new AbortController();
		const timer = setTimeout(async () => {
			try {
				const response = await fetch(
					"/api/auth/availability?username=" + encodeURIComponent(candidate),
					{ signal: controller.signal },
				);
				if (response.ok)
					setHint(
						(await response.json()).available
							? "Nome disponível"
							: "Escolha outro nome",
					);
			} catch {}
		}, 300);
		return () => {
			clearTimeout(timer);
			controller.abort();
		};
	}, [candidate]);
	const [register, mode] = useState(false);
	const [busy, lock] = useState(false);
	const [message, setMessage] = useState("");
	const [invalid, setInvalid] = useState("");
	const fieldError = (name: string) =>
		invalid === name && message ? (
			<span id="account-error" role="alert">
				{message}
			</span>
		) : null;
	const fieldAttrs = (name: string) =>
		invalid === name && message
			? { "aria-invalid": true as const, "aria-errormessage": "account-error" }
			: {};
	const [saved, showSaved] = useState(false);
	const version = useRef(0);
	const lastAccount = useRef<string | null | undefined>(undefined);
	const profile = session?.user?.profile;
	async function read() {
		const revision = ++version.current;
		const data = (await auth("me")) as AccountData;
		if (revision === version.current) {
			if (
				lastAccount.current !== undefined &&
				lastAccount.current !== (data.user?.email ?? null)
			)
				window.dispatchEvent(new Event("account-change"));
			lastAccount.current = data.user?.email ?? null;
			setSession(data);
		}
		return data;
	}
	useEffect(() => {
		if (flow) history.replaceState(null, "", location.pathname);
		function sync() {
			read().catch(() => setSession(null));
		}
		sync();
		const show = () => {
			sync();
			setOpen(true);
		};
		window.addEventListener("show-account", show);
		window.addEventListener("focus", sync);
		window.addEventListener("pageshow", sync);
		return () => {
			window.removeEventListener("show-account", show);
			window.removeEventListener("focus", sync);
			window.removeEventListener("pageshow", sync);
		};
	}, []);
	function close() {
		setOpen(false);
		setFlow("");
		mode(false);
		setMessage("");
		setInvalid("");
		showSaved(false);
	}
	async function run(action: () => Promise<void>) {
		if (busy) return;
		lock(true);
		setMessage("");
		setInvalid("");
		showSaved(false);
		try {
			await action();
		} catch (e) {
			if (e instanceof FormError && e.field) {
				setInvalid(e.field);
				document
					.querySelector<HTMLElement>(`.account [name="${e.field}"]`)
					?.focus();
			}
			setMessage(
				e instanceof Error && e.message !== "Failed to fetch"
					? e.message
					: "Não foi possível conectar. Tente novamente.",
			);
		} finally {
			lock(false);
		}
	}
	function submit(e: FormEvent<HTMLFormElement>) {
		e.preventDefault();
		const values = Object.fromEntries(new FormData(e.currentTarget));
		run(async () => {
			if (flow) {
				if (flow === "forgot") {
					await auth("request-password-reset", values);
					setMessage(
						"Se houver uma conta, você receberá as instruções por e-mail.",
					);
				} else if (flow === "delete") {
					await auth("delete-user", values);
					location.replace(location.pathname);
					return;
				} else if (flow === "verify") {
					await auth("confirm-email", { token: token.current });
					await read();
					setMessage("E-mail confirmado.");
				} else {
					await auth("reset-password", { ...values, token: token.current });
					await read();
					setMessage("Senha atualizada. Entre novamente.");
				}
				setFlow("");
				return;
			}
			if (session?.user) {
				await auth("profile", values);
				await read();
				showSaved(true);
				window.dispatchEvent(new Event("account-change"));
			} else {
				const result = await auth(
					register ? "sign-up/email" : "sign-in/email",
					values,
				);
				if (result.pending) {
					location.assign("/conta/");
					return;
				}
				if (register) {
					location.assign("/conta/confirmar/");
					return;
				}
				const current = await read();
				if (current.user?.profile && !register) {
					window.dispatchEvent(new Event("account-change"));
					close();
				}
			}
		});
	}
	const title = flow
		? (
				{
					forgot: "Recuperar senha",
					reset: "Nova senha",
					verify: "Confirmar e-mail",
					delete: "Excluir conta",
				} as Record<string, string>
			)[flow]
		: session?.user
			? profile
				? "Meu perfil"
				: "Escolha seu perfil"
			: register
				? "Crie sua conta"
				: "Entrar no Vacation";
	return (
		<>
			<button
				className={"account-trigger" + (session?.user ? " signed" : " outline")}
				onClick={() => {
					if (session?.pendingUntil) {
						location.assign("/conta/");
						return;
					}
					setOpen(true);
					run(async () => {
						await read();
					});
				}}
			>
				{session?.user ? (
					<>
						<span className="avatar" aria-hidden="true">
							{(profile?.displayName || profile?.username || "?")
								.slice(0, 1)
								.toUpperCase()}
						</span>
						<span className="sr-only">
							{profile ? "@" + profile.username : "Meu perfil"}
						</span>
					</>
				) : (
					<>
						<UserRound className="tab-icon" />
						<span>{session?.pendingUntil ? "Exclusão agendada" : "Entrar"}</span>
					</>
				)}
			</button>
			{open && (
				<Dialog title={title} close={close} sheet>
					<div className="account-layout">
						<div className="account">
							<img width="42" src="/mark.svg" alt="" />
							<h2>{title}</h2>
							{session?.user ? (
								<p className="private-email">{session.user.email} · privado</p>
							) : (
								<p>Explore o mapa sem conta ou entre para criar seu perfil.</p>
							)}
							<form
								key={flow + (session?.user?.email ?? String(register))}
								onSubmit={submit}
							>
								{flow === "forgot" ? (
									<label>
										E-mail
										<input
											type="email"
											name="email"
											{...fieldAttrs("email")}
											required
										/>
										{fieldError("email")}
									</label>
								) : flow === "reset" ? (
									<label>
										Nova senha
										<input
											name="newPassword"
											{...fieldAttrs("newPassword")}
											type="password"
											minLength={12}
											maxLength={128}
											autoComplete="new-password"
											required
										/>
										{fieldError("newPassword")}
									</label>
								) : flow === "delete" ? (
									<>
										<p>
											Seu perfil, relatos e fotos ficam ocultos agora e suas
											sessões são encerradas. Entre em até 14 dias para
											cancelar. Depois, a conta, os salvos, relatos e fotos
											serão apagados. Lugares aceitos permanecem sem seu nome.
										</p>
										<label>
											Senha atual
											<input
												type="password"
												name="password"
												required
												{...fieldAttrs("password")}
												autoComplete="current-password"
											/>
											{fieldError("password")}
										</label>
										<label>
											Digite EXCLUIR para confirmar
											<input
												name="confirm"
												{...fieldAttrs("confirm")}
												required
												pattern="EXCLUIR"
											/>
											{fieldError("confirm")}
										</label>
									</>
								) : flow === "verify" ? (
									<p>Confirme o endereço usado para criar a conta.</p>
								) : session?.user ? (
									<>
										<label>
											Identificador público
											<input
												name="username"
												{...fieldAttrs("username")}
												autoComplete="username"
												required
												readOnly={!!profile}
												minLength={3}
												maxLength={20}
												pattern="[A-Za-z0-9_]{3,20}"
												defaultValue={profile?.username}
												placeholder="seu_nome"
												aria-describedby="username-rule"
											/>
											{fieldError("username")}
										</label>
										<small id="username-rule">
											{profile
												? "Seu identificador é fixo nesta versão."
												: "De 3 a 20 letras sem acento, números ou sublinhados. O nome é fixo."}
										</small>
										<label>
											Nome de exibição
											<input
												name="displayName"
												{...fieldAttrs("displayName")}
												required
												maxLength={50}
												defaultValue={profile?.displayName ?? ""}
												placeholder="Como quer aparecer"
											/>
											{fieldError("displayName")}
										</label>
										<label>
											Bio
											<textarea
												name="bio"
												{...fieldAttrs("bio")}
												maxLength={200}
												rows={3}
												defaultValue={profile?.bio ?? ""}
											/>
											{fieldError("bio")}
										</label>
									</>
								) : (
									<>
										{register && (
											<>
												<label>
													Identificador público
													<input
														name="username"
														{...fieldAttrs("username")}
														required
														minLength={3}
														maxLength={20}
														pattern="[A-Za-z0-9_]{3,20}"
														onChange={(e) => setCandidate(e.target.value)}
														aria-describedby="availability"
													/>
													{fieldError("username")}
												</label>
												<small id="availability" role="status">
													{hint ||
														"De 3 a 20 letras sem acento, números ou sublinhados. O nome é fixo."}
												</small>
												<label>
													Data de nascimento
													<input
														type="date"
														name="birthDate"
														{...fieldAttrs("birthDate")}
														autoComplete="bday"
														required
														aria-describedby="age-rule"
													/>
													{fieldError("birthDate")}
												</label>
												<small id="age-rule">
													Cadastro a partir dos 18 anos. Não guardamos a data de
													nascimento.
												</small>
											</>
										)}
										<label>
											E-mail
											<input
												type="email"
												name="email"
												{...fieldAttrs("email")}
												autoComplete="email"
												required
												placeholder="voce@exemplo.com"
											/>
											{fieldError("email")}
										</label>
										<label>
											Senha
											<input
												name="password"
												{...fieldAttrs("password")}
												type="password"
												required
												autoComplete={
													register ? "new-password" : "current-password"
												}
												minLength={register ? 12 : undefined}
												maxLength={128}
												placeholder={
													register ? "Pelo menos 12 caracteres" : "Sua senha"
												}
											/>
											{fieldError("password")}
										</label>
									</>
								)}
								{register && !flow && !session?.user && (
									<label className="terms">
										<input
											type="checkbox"
											required
											name="terms"
											{...fieldAttrs("terms")}
											value="2026-12-16-rascunho"
										/>{" "}
										Aceito os <a href="/termos/">termos de uso</a> e li a{" "}
										<a href="/privacidade/">política de privacidade</a>.
										{fieldError("terms")}
									</label>
								)}
								{message && !invalid && <div role="alert">{message}</div>}
								{saved && <div role="status">Perfil salvo.</div>}
								<button
									className="primary"
									type="submit"
									disabled={busy || !session}
								>
									{busy
										? "Aguarde…"
										: flow
											? title
											: session?.user
												? "Salvar perfil"
												: register
													? "Criar conta"
													: "Entrar"}
									<ArrowRight />
								</button>
							</form>
							{flow ? (
								<button onClick={() => setFlow("")}>Voltar</button>
							) : (
								<>
									{!session?.user && !register && (
										<a href="/conta/confirmar/">Reenviar confirmação</a>
									)}
									{!session?.user && !register && (
										<button
											className="mode"
											onClick={() =>
												session?.mail
													? setFlow("forgot")
													: setMessage(
															"Envio de e-mail indisponível nesta demonstração.",
														)
											}
										>
											Esqueci minha senha
										</button>
									)}
									{session?.user && session.mail && !session.user.verified && (
										<button
											onClick={() =>
												run(async () => {
													await auth("send-verification-email", {
														email: session.user?.email,
													});
													setMessage("Confira sua caixa de entrada.");
												})
											}
										>
											Reenviar confirmação para poder contribuir
										</button>
									)}
									{session?.user && (
										<button
											className="erase"
											onClick={() => {
												showSaved(false);
												setMessage("");
												setInvalid("");
												setFlow("delete");
											}}
										>
											Excluir conta
										</button>
									)}
									{profile && (
										<a
											className="mode"
											href={"/@" + encodeURIComponent(profile.username)}
											onClick={close}
										>
											Ver perfil público
										</a>
									)}
									{session?.user ? (
										<button
											className="logout"
											disabled={busy}
											onClick={() =>
												run(async () => {
													await auth("sign-out", {});
													window.dispatchEvent(new Event("account-change"));
													version.current++;
													lastAccount.current = null;
													setSession({ ...session, user: null });
													close();
												})
											}
										>
											<LogOut /> Sair da conta
										</button>
									) : (
										<>
											<button
												className="mode"
												disabled={busy}
												onClick={() => {
													mode(!register);
													setMessage("");
													setInvalid("");
												}}
											>
												{register ? "Já tenho conta" : "Criar conta com e-mail"}
											</button>
										</>
									)}
								</>
							)}
							{session?.user && <a href="/conta/">Minha conta</a>}
							<small className="sandbox">
								Demonstração local. Use dados de teste. As contas são
								temporárias.
							</small>
						</div>
						<aside className="account-aside">
							<div>
								<h3>O mapa continua aberto</h3>
								<p>
									Ver lugares, fotos e relatos não exige cadastro. A conta serve
									para guardar o que você encontrou e para contar onde já
									esteve.
								</p>
							</div>
						</aside>
					</div>
				</Dialog>
			)}
		</>
	);
}

export function PublicProfile({ username }: { username: string }) {
	const [profile, setProfile] = useState<{
		posts?: { id: string; name: string }[];
		username: string;
		bio: string;
		displayName: string | null;
	} | null>(null);
	const [failed, fail] = useState(false);
	useEffect(() => {
		const controller = new AbortController();
		fetch("/api/auth/profiles/" + username + "?posts=1", {
			signal: controller.signal,
		})
			.then((response) => {
				if (!response.ok) throw new Error();
				return response.json();
			})
			.then((data) => {
				if (!controller.signal.aborted) setProfile(data);
			})
			.catch(() => {
				if (!controller.signal.aborted) fail(true);
			});
		return () => controller.abort();
	}, [username]);
	return (
		<div className="account">
			{profile ? (
				<>
					<strong className="avatar" aria-hidden="true">
						{[...(profile.displayName || profile.username)][0].toUpperCase()}
					</strong>
					<h2>{profile.displayName || "@" + profile.username}</h2>
					{profile.displayName && <p>@{profile.username}</p>}
					<p>{profile.bio}</p>
					{!profile.posts?.length && <p>Nenhum registro para mostrar.</p>}
					{profile.posts?.map((post) => (
						<a className="entry" key={post.id} href={"#/posts/" + post.id}>
							{post.name}
						</a>
					))}
				</>
			) : (
				<p role="status">{failed ? "Perfil indisponível." : "Carregando…"}</p>
			)}
		</div>
	);
}
