import { useEffect, useMemo, useState, useRef, type FormEvent } from "react";
import {
	ArrowLeft,
	ArrowRight,
	Bookmark,
	Check,
	Flag,
	MapPin,
	Plus,
	Trash2,
	X,
	Camera,
	Lock,
} from "lucide-react";
import L from "leaflet";
import { basemap } from "./basemap";
import { Dialog } from "./details";
import {
	categories,
	request,
	type Place,
	type Post,
	type Result,
	type Photo,
} from "./model";
import "./community.css";

type PlaceStatus = "approved" | "pending" | "refused";
type Item = {
	kind: "post" | "place";
	name: string;
	id: string;
	placeStatus?: PlaceStatus;
	// RN-MOD-09: publicação removida, só para o autor, com a regra descumprida.
	removed?: Rule | null;
	// Salvos: o lugar do item, para o mapa dos salvos.
	placeId?: string;
	placeName?: string;
	latitude?: number;
	longitude?: number;
};
type Review = {
	id: string;
	kind: string;
	reason: string;
	target: string;
	payload?: {
		name: string;
		context: string;
		lat: number;
		lon: number;
		category: string;
		duplicates?: Duplicate[];
	};
	// Denúncia de lugar: lugares parecidos por perto, para unir.
	similar?: Duplicate[] | null;
};
type Rule = { title: string; description: string };
// Decisão registrada, que qualquer moderador pode desfazer.
type Decision = {
	id: string;
	kind: "post" | "place";
	action: string;
	name: string;
	rule: string | null;
	moderator: string | null;
	createdAt: string;
	undoneAt: string | null;
};
const decisionNames: Record<string, string> = {
	approve: "Aprovada",
	remove: "Removida",
	hide: "Ocultado",
	merge: "Unido",
	dismiss: "Arquivada",
	sensitive: "Marcado como área sensível",
	unsensitive: "Área sensível desmarcada",
};
type Duplicate = {
	id: string;
	name: string;
	context: string;
	pending: boolean;
};
class RequestError extends Error {
	constructor(
		message: string,
		readonly data: { duplicates?: Duplicate[] } | null,
	) {
		super(message);
	}
}
type Mine = {
	posts: Item[];
	saved: Item[];
	moderator: boolean;
	reviews: Review[];
	actions: Decision[];
	rules: (Rule & { id: string })[];
	suggestions: {
		id: string;
		target: string;
		name: string;
		outcome: string | null;
	}[];
};
type Action = {
	type: "mine" | "write" | "edit" | "review" | "suggest";
	place?: Place;
	post?: Post;
};
const changed = () => window.dispatchEvent(new Event("refresh-map"));
function open(action: Action) {
	window.dispatchEvent(new CustomEvent("community", { detail: action }));
}
async function api<T>(
	path: string,
	body?: object,
	method = body ? "POST" : "GET",
): Promise<T> {
	const form = body instanceof FormData;
	const response = await fetch("/api/community/" + path, {
		method,
		headers: form ? {} : { "Content-Type": "application/json" },
		body: form ? body : body ? JSON.stringify(body) : undefined,
		cache: "no-store",
	});
	if (response.status === 401 || (response.status === 403 && path === "mine")) {
		window.dispatchEvent(new Event("show-account"));
		throw Error("Entre e complete o perfil para continuar.");
	}
	const data = await response.json().catch(() => null);
	if (!response.ok)
		throw new RequestError(
			response.status === 413
				? "Cada foto deve ter no máximo 5 MiB."
				: data?.message || "Não foi possível completar a ação.",
			data,
		);
	return data;
}
function useTask() {
	const [busy, set] = useState(false),
		[error, fail] = useState("");
	async function run(fn: () => Promise<void>) {
		if (busy) return;
		set(true);
		fail("");
		try {
			await fn();
		} catch (e) {
			fail(e instanceof Error ? e.message : "Tente novamente.");
		} finally {
			set(false);
		}
	}
	return { busy, run, warning: error ? <p role="alert">{error}</p> : null };
}
export function Actions({ post, place }: { post?: Post; place?: Place }) {
	const [mine, set] = useState<Mine>();
	const id = (post || place)!.id;
	const kind = post ? "post" : "place";
	const saved = mine?.saved.some((x) => x.id === id && x.kind === kind);
	const own = post && mine?.posts.some((x) => x.id === id);
	const { busy, run, warning } = useTask();
	useEffect(() => {
		let active = true;
		function read() {
			fetch("/api/community/mine")
				.then((r) => (r.ok ? r.json() : undefined))
				.then((v) => {
					if (active) set(v);
				})
				.catch(() => {
					if (active) set(undefined);
				});
		}
		read();
		window.addEventListener("account-change", read);
		return () => {
			active = false;
			window.removeEventListener("account-change", read);
		};
	}, []);
	return (
		<div className="actions">
			<button
				disabled={busy}
				onClick={() =>
					run(async () => {
						if (!mine) {
							await api("mine");
							return;
						}
						await api("save", { target: id, kind, save: !saved });
						set(await api("mine"));
					})
				}
			>
				<Bookmark fill={saved ? "currentColor" : "none"} />
				{saved ? "Salvo" : "Salvar"}
			</button>
			{place && (
				<button onClick={() => open({ type: "write", place })}>
					<Plus />
					Publicar aqui
				</button>
			)}
			{own && (
				<>
					<button onClick={() => open({ type: "edit", post })}>Editar</button>
					<button
						disabled={busy}
						onClick={() =>
							run(async () => {
								if (!window.confirm("Excluir esta publicação e suas fotos?"))
									return;
								await api("post/" + id, undefined, "DELETE");
								location.hash = "/places/" + post.place.id;
								changed();
							})
						}
					>
						Excluir
					</button>
				</>
			)}
			{place && (
				<button onClick={() => open({ type: "suggest", place })}>
					Sugerir correção
				</button>
			)}
			<button onClick={() => open({ type: "review", place, post })}>
				<Flag />
				Denunciar
			</button>
			{place && mine?.moderator && <Sensitive place={place} />}
			{warning}
		</div>
	);
}
// Só moderadores: marcar área sensível e ver o ponto exato (decisão de 16/12/2026).
function Sensitive({ place }: { place: Place }) {
	const [info, set] = useState<{
		sensitive: boolean;
		exact: { latitude: number; longitude: number } | null;
	}>();
	const { busy, run, warning } = useTask();
	useEffect(() => {
		api<NonNullable<typeof info>>("place/" + place.id)
			.then(set)
			.catch(() => set(undefined));
	}, [place.id]);
	if (!info) return null;
	return (
		<div className="moderator-note">
			{info.exact && (
				<p>
					Área sensível. Ponto exato, só para moderadores: {info.exact.latitude}
					, {info.exact.longitude}
				</p>
			)}
			<button
				disabled={busy}
				onClick={() =>
					run(async () => {
						await api("sensitive", {
							place: place.id,
							sensitive: !info.sensitive,
						});
						set(await api("place/" + place.id));
						changed();
					})
				}
			>
				{info.sensitive
					? "Desmarcar área sensível"
					: "Marcar como área sensível"}
			</button>
			{warning}
		</div>
	);
}
export function Community() {
	const [state, set] = useState<{ action: Action; mine: Mine }>();
	const [error, fail] = useState("");
	function close() {
		set(undefined);
		fail("");
	}
	useEffect(() => {
		let revision = 0;
		function receive(e: Event) {
			const action = (e as CustomEvent<Action>).detail,
				n = ++revision;
			api<Mine>("mine")
				.then((mine) => {
					if (n === revision) set({ mine, action });
				})
				.catch((e) => {
					if (!e.message.startsWith("Entre"))
						fail("Não foi possível abrir a área pessoal.");
				});
		}
		function reset() {
			revision++;
			close();
		}
		window.addEventListener("community", receive);
		window.addEventListener("account-change", reset);
		return () => {
			window.removeEventListener("community", receive);
			window.removeEventListener("account-change", reset);
		};
	}, []);
	function go(route: string) {
		close();
		changed();
		location.hash = "/" + route;
	}
	return (
		<>
			<button
				className="nav-link"
				aria-current={state?.action.type === "mine" ? "page" : undefined}
				aria-label="Salvos e contribuições"
				onClick={() => open({ type: "mine" })}
			>
				<Bookmark className="tab-icon" />
				Salvos
			</button>
			<button
				className="accent new-post"
				onClick={() => open({ type: "write" })}
			>
				<Plus />
				Publicar
			</button>
			{error && (
				<Dialog close={close} title="Erro">
					<p className="notice">{error}</p>
				</Dialog>
			)}
			{state && (
				<Dialog close={close} title="Contribuições" sheet>
					<div
						className={
							"contribute" + (state.action.type === "mine" ? " library" : "")
						}
					>
						{state.action.type === "mine" ? (
							<Library mine={state.mine} go={go} />
						) : state.action.type === "review" ||
							state.action.type === "suggest" ? (
							<ReviewForm action={state.action} />
						) : (
							<Editor action={state.action} go={go} />
						)}
					</div>
				</Dialog>
			)}
		</>
	);
}
function Library({ mine, go }: { mine: Mine; go: (s: string) => void }) {
	const { busy, run, warning } = useTask();
	const [tab, choose] = useState("Salvos");
	const [items, set] = useState(mine);
	function act(path: string, values: object) {
		run(async () => {
			await api(path, values);
			set(await api("mine"));
			changed();
		});
	}
	function links(list: Item[], saved = false) {
		return list.length ? (
			list.map((x) => (
				<div className="entry" key={x.kind + x.id}>
					<button
						disabled={busy || !!x.removed}
						onClick={() =>
							x.placeStatus && x.placeStatus !== "approved"
								? // Fora do ar: só o autor abre, pelo editor.
									run(async () =>
										open({
											type: "edit",
											post: await api<Post>("post/" + x.id),
										}),
									)
								: go((x.kind === "place" ? "places/" : "posts/") + x.id)
						}
					>
						{x.kind === "place" ? <MapPin /> : <Camera />}
						{x.name}
						{x.placeStatus === "pending" && " · aguardando aprovação do lugar"}
						{x.placeStatus === "refused" && " · lugar recusado, escolha outro"}
						{x.removed && " · removida: " + x.removed.title}
					</button>
					{saved && (
						<button
							disabled={busy}
							aria-label={"Remover " + x.name + " dos salvos"}
							onClick={() =>
								act("save", { target: x.id, kind: x.kind, save: false })
							}
						>
							<X />
						</button>
					)}
				</div>
			))
		) : (
			<p>Nenhum item por enquanto.</p>
		);
	}
	return (
		<div className={"library-body" + (tab === "Salvos" ? " with-map" : "")}>
			<div className="library-list">
				<h2>Minha área</h2>
				<p className="private-note">
					<Lock /> Só você vê esta área
				</p>
				<div className="tabs" role="group" aria-label="Seções">
					{[
						"Salvos",
						"Publicações",
						"Sugestões",
						...(mine.moderator ? ["Moderação"] : []),
					].map((t) => (
						<button key={t} aria-pressed={tab === t} onClick={() => choose(t)}>
							{t}
						</button>
					))}
				</div>
				{warning}
				{tab === "Salvos" && (
					<>
						<h3>Lugares</h3>
						{links(
							items.saved.filter((x) => x.kind === "place"),
							true,
						)}
						<h3>Publicações</h3>
						{links(
							items.saved.filter((x) => x.kind === "post"),
							true,
						)}
					</>
				)}
				{tab === "Publicações" && links(items.posts)}
				{tab === "Sugestões" &&
					(items.suggestions.length ? (
						items.suggestions.map((x) => (
							<p key={x.id}>
								{x.name} ·{" "}
								{x.outcome === "merge" ? (
									<button onClick={() => go("places/" + x.target)}>
										Unida a um lugar existente · Ver lugar
									</button>
								) : x.outcome === "approve" ? (
									<button onClick={() => go("places/" + x.target)}>
										Aprovada · Ver lugar
									</button>
								) : x.outcome ? (
									"Encerrada"
								) : (
									"Aguardando revisão"
								)}
							</p>
						))
					) : (
						<p>Você ainda não enviou sugestões.</p>
					))}
				{tab === "Publicações" && items.posts.some((x) => x.removed) && (
					<div role="note">
						{items.posts
							.filter((x) => x.removed)
							.map((x) => (
								<p key={x.id}>
									<strong>{x.name} foi removida.</strong> Regra descumprida:{" "}
									{x.removed!.title}. {x.removed!.description}
								</p>
							))}
					</div>
				)}
				{tab === "Moderação" && (
					<Queue mine={items} busy={busy} act={act} go={go} />
				)}
			</div>
			{tab === "Salvos" && (
				<div className="library-map">
					<SavedMap items={items.saved} go={go} />
				</div>
			)}
		</div>
	);
}

// Etapa 7: cada decisão pede a regra quando remove ou oculta, e qualquer
// moderador desfaz qualquer decisão em "Decisões recentes".
function Queue({
	mine,
	busy,
	act,
	go,
}: {
	mine: Mine;
	busy: boolean;
	act: (path: string, values: object) => void;
	go: (r: string) => void;
}) {
	const [rules, choose] = useState<Record<string, string>>({});
	const [sensitive, mark] = useState<Record<string, boolean>>({});
	const label: Record<string, string> = {
		approve: "Aprovar",
		hide: "Ocultar",
		remove: "Remover",
		dismiss: "Arquivar",
	};
	return (
		<>
			{mine.reviews.length ? (
				mine.reviews.map((r) => {
					const needsRule = r.kind === "post" || r.kind === "place";
					const merge = (r.payload?.duplicates ?? r.similar ?? []).filter(
						(d) => !d.pending,
					);
					const actions =
						r.kind === "proposal" || r.kind === "correction"
							? ["approve", "dismiss"]
							: r.kind === "post"
								? ["remove", "dismiss"]
								: ["hide", "dismiss"];
					return (
						<section key={r.id}>
							<h3>
								{r.kind === "proposal"
									? "Sugestão"
									: r.kind === "correction"
										? "Correção"
										: "Denúncia"}
							</h3>
							{r.payload && (
								<p>
									{r.payload.name}, {r.payload.context} ·{" "}
									{categories[r.payload.category]} · {r.payload.lat},{" "}
									{r.payload.lon}
								</p>
							)}
							{!!r.payload?.duplicates?.length && (
								<div role="note">
									<strong>Possível duplicado a até 50 m:</strong>
									<ul>
										{r.payload.duplicates.map((d) => (
											<li key={d.id}>
												{d.pending ? (
													`${d.name}, ${d.context} (sugestão pendente)`
												) : (
													<button onClick={() => go("places/" + d.id)}>
														{d.name}, {d.context}
													</button>
												)}
											</li>
										))}
									</ul>
								</div>
							)}
							<p>{r.reason}</p>
							{needsRule && (
								<label>
									Regra descumprida
									<select
										value={rules[r.id] ?? ""}
										onChange={(e) =>
											choose({ ...rules, [r.id]: e.target.value })
										}
									>
										<option value="">Escolha a regra</option>
										{mine.rules.map((x) => (
											<option key={x.id} value={x.id}>
												{x.title}
											</option>
										))}
									</select>
								</label>
							)}
							{r.kind === "proposal" && (
								<label className="check">
									<input
										type="checkbox"
										checked={!!sensitive[r.id]}
										onChange={(e) =>
											mark({ ...sensitive, [r.id]: e.target.checked })
										}
									/>
									Aprovar como área sensível
								</label>
							)}
							<div className="actions">
								{r.kind !== "proposal" && (
									<button
										onClick={() =>
											go((r.kind === "post" ? "posts/" : "places/") + r.target)
										}
									>
										Ver conteúdo
									</button>
								)}
								{actions.map((a) => (
									<button
										disabled={
											busy || (a !== "dismiss" && needsRule && !rules[r.id])
										}
										key={a}
										onClick={() =>
											act("moderate", {
												id: r.id,
												action: a,
												...(needsRule && a !== "dismiss"
													? { rule: rules[r.id] }
													: {}),
												...(a === "approve" && sensitive[r.id]
													? { sensitive: true }
													: {}),
											})
										}
									>
										{a === "dismiss" && r.kind === "proposal"
											? "Recusar"
											: label[a]}
									</button>
								))}
								{(r.kind === "proposal" || r.kind === "place") &&
									merge.map((d) => (
										<button
											key={d.id}
											disabled={busy}
											onClick={() =>
												act("moderate", {
													id: r.id,
													action: "merge",
													into: d.id,
												})
											}
										>
											Unir a {d.name}
										</button>
									))}
							</div>
						</section>
					);
				})
			) : (
				<p>Fila vazia.</p>
			)}
			<h3>Decisões recentes</h3>
			{mine.actions.length ? (
				mine.actions.map((a) => (
					<div className="entry" key={a.id}>
						<p>
							{decisionNames[a.action] ?? a.action}: {a.name}
							{a.rule ? " · " + a.rule : ""}
							{a.moderator ? " · @" + a.moderator : ""} ·{" "}
							{new Date(a.createdAt).toLocaleString("pt-BR")}
						</p>
						{a.undoneAt ? (
							<small>Desfeita</small>
						) : (
							<button
								disabled={busy}
								aria-label={
									"Desfazer: " +
									(decisionNames[a.action] ?? a.action) +
									" " +
									a.name
								}
								onClick={() => act("undo", { id: a.id })}
							>
								Desfazer
							</button>
						)}
					</div>
				))
			) : (
				<p>Nenhuma decisão ainda.</p>
			)}
		</>
	);
}

// Etapa 6: os lugares salvos e os lugares das publicações salvas no mapa.
// A lista logo abaixo traz os mesmos itens para teclado e leitor de tela.
function SavedMap({ items, go }: { items: Item[]; go: (r: string) => void }) {
	const ref = useRef<HTMLDivElement>(null);
	const open = useRef(go);
	open.current = go;
	const places = useMemo(() => {
		const seen = new Map<
			string,
			{
				placeId: string;
				placeName: string;
				latitude: number;
				longitude: number;
			}
		>();
		for (const x of items)
			if (x.placeId && x.latitude !== undefined && !seen.has(x.placeId))
				seen.set(x.placeId, {
					placeId: x.placeId,
					placeName: x.placeName ?? x.name,
					latitude: x.latitude,
					longitude: x.longitude ?? 0,
				});
		return [...seen.values()];
	}, [items]);
	useEffect(() => {
		if (!places.length) return;
		const map = L.map(ref.current!, {
			attributionControl: false,
			zoomControl: false,
			keyboard: false,
		});
		L.tileLayer(basemap.url, { maxZoom: basemap.maxZoom }).addTo(map);
		for (const p of places)
			L.circleMarker([p.latitude, p.longitude], {
				radius: 11,
				color: "#fff",
				fillColor: "#B0126B",
				fillOpacity: 1,
				weight: 2.5,
			})
				.bindTooltip(p.placeName)
				.on("click", () => open.current("places/" + p.placeId))
				.addTo(map);
		map.fitBounds(
			L.latLngBounds(places.map((p) => [p.latitude, p.longitude])),
			{ padding: [30, 30], maxZoom: 15 },
		);
		return () => {
			map.remove();
		};
	}, [places]);
	if (!places.length) return null;
	return (
		<>
			<div
				className="saved-map"
				ref={ref}
				role="img"
				aria-label={
					"Mapa com " +
					places.length +
					(places.length === 1 ? " lugar salvo" : " lugares salvos")
				}
			/>
			<small className="credit">
				© <a href={basemap.credit.href}>{basemap.credit.label}</a>
			</small>
		</>
	);
}

function Pin({ place }: { place?: Place }) {
	const ref = useRef<HTMLDivElement>(null);
	const [lat, y] = useState(place?.latitude.toString() ?? ""),
		[lon, x] = useState(place?.longitude.toString() ?? "");
	useEffect(() => {
		const map = L.map(ref.current!, { attributionControl: false }).setView(
			place ? [place.latitude, place.longitude] : [-22.94, -43.19],
			place ? 15 : 11,
		);
		L.tileLayer(basemap.url, { maxZoom: basemap.maxZoom }).addTo(map);
		let point: L.CircleMarker | undefined;
		function mark(a: number, b: number) {
			point?.remove();
			point = L.circleMarker([a, b], {
				color: "#B0126B",
				fillOpacity: 0.8,
			}).addTo(map);
		}
		if (place) mark(place.latitude, place.longitude);
		map.on("click", (e) => {
			const p = e.latlng.wrap();
			y(p.lat.toFixed(6));
			x(p.lng.toFixed(6));
			mark(p.lat, p.lng);
		});
		return () => {
			map.remove();
		};
	}, [place]);
	return (
		<>
			<div
				className="picker"
				ref={ref}
				role="region"
				aria-label="Clique no mapa ou informe coordenadas"
			/>
			<small>
				© <a href={basemap.credit.href}>{basemap.credit.label}</a> · Selecione o
				ponto público ou informe as coordenadas.
			</small>
			<div className="coords">
				<label>
					Latitude
					<input
						required
						name="lat"
						type="number"
						step="any"
						min="-90"
						max="90"
						value={lat}
						onChange={(e) => y(e.target.value)}
					/>
				</label>
				<label>
					Longitude
					<input
						name="lon"
						required
						type="number"
						step="any"
						min="-180"
						max="179.999999"
						value={lon}
						onChange={(e) => x(e.target.value)}
					/>
				</label>
			</div>
		</>
	);
}
function ReviewForm({
	action,
	onPlace,
}: {
	action: Action;
	// No editor: o lugar pendente sugerido já fica escolhido para a publicação.
	onPlace?: (place: PickPlace) => void;
}) {
	const { busy, run, warning } = useTask();
	const [done, finish] = useState(false);
	// RN-PLC-11: o aviso de duplicado não bloqueia; quem sugere confere e confirma.
	const [duplicates, warn] = useState<Duplicate[]>([]);
	const { place, post } = action;
	const suggestion = action.type === "suggest";
	function submit(e: FormEvent<HTMLFormElement>) {
		e.preventDefault();
		const values = Object.fromEntries(new FormData(e.currentTarget));
		const confirm = duplicates.length > 0;
		run(async () => {
			try {
				const result = await api<{ place?: PickPlace }>("review", {
					...values,
					confirm,
					kind: suggestion
						? place
							? "correction"
							: "proposal"
						: post
							? "post"
							: "place",
					target: post?.id ?? place?.id,
					lat: Number(values.lat),
					lon: Number(values.lon),
				});
				if (onPlace && result.place) onPlace(result.place);
				else finish(true);
			} catch (error) {
				const found =
					error instanceof RequestError ? error.data?.duplicates : undefined;
				if (!found?.length) throw error;
				warn(found);
			}
		});
	}
	if (done)
		return (
			<p role="status">
				<Check /> Enviado para revisão.{" "}
				{suggestion ? "Acompanhe em Minha área → Sugestões." : ""}
			</p>
		);
	return (
		<form
			onSubmit={submit}
			// Mudou o nome ou o ponto: o aviso anterior não vale mais.
			onChange={() => duplicates.length && warn([])}
		>
			<h2>
				{suggestion
					? place
						? "Sugerir correção"
						: "Sugerir lugar"
					: "Denunciar conteúdo"}
			</h2>
			{suggestion && (
				<>
					<label>
						Nome do lugar
						<input
							name="name"
							required
							maxLength={180}
							defaultValue={place?.name}
						/>
					</label>
					<label>
						Cidade, região ou país
						<input name="context" required defaultValue={place?.context} />
					</label>
					<label>
						Categoria
						<select name="category" defaultValue={place?.categories[0]}>
							{Object.entries(categories).map(([key, name]) => (
								<option value={key} key={key}>
									{name}
								</option>
							))}
						</select>
					</label>
					<Pin place={place} />
					<small>
						Não indique residências ou áreas sensíveis. Moderadores revisam a
						ficha antes de torná-la pública.
					</small>
				</>
			)}
			<label>
				{suggestion ? "Justificativa" : "Motivo da denúncia"}
				<textarea name="reason" maxLength={1000} required />
			</label>
			{warning}
			{duplicates.length > 0 && (
				<div role="alert">
					<p>
						Já existe um lugar com nome parecido a até 50 m. Confira se não é o
						mesmo:
					</p>
					<ul>
						{duplicates.map((d) => (
							<li key={d.id}>
								{d.name}, {d.context}
								{d.pending && " (sugestão aguardando revisão)"}
							</li>
						))}
					</ul>
					<p>Se for outro lugar, envie mesmo assim e um moderador decide.</p>
				</div>
			)}
			<button className="primary" disabled={busy}>
				{duplicates.length ? "Enviar mesmo assim" : "Enviar para revisão"}
			</button>
		</form>
	);
}
type Pick = Photo & { file?: File };
function Editor({ action, go }: { action: Action; go: (s: string) => void }) {
	const { post } = action;
	const [place, choose] = useState<PickPlace | undefined>(
		post?.place ?? action.place,
	);
	const [suggest, propose] = useState(false);
	const [matches, list] = useState<Result[]>([]);
	const [photos, set] = useState<Pick[]>(post?.photos ?? []);
	const [preview, review] = useState(false);
	const [name, search] = useState("");
	const [saved, waiting] = useState(false);
	const { busy, run, warning } = useTask();
	const urls = useRef<string[]>([]);
	useEffect(
		() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)),
		[],
	);
	useEffect(() => {
		const a = new AbortController();
		const timer = setTimeout(() => {
			if (!name.trim()) {
				list([]);
				return;
			}
			request<{ items: Result[] }>(
				"search?q=" + encodeURIComponent(name),
				a.signal,
			)
				.then((r) => {
					if (!a.signal.aborted)
						list(r.items.filter((i) => i.kind === "place"));
				})
				.catch(() => {
					if (!a.signal.aborted) list([]);
				});
		}, 220);
		return () => {
			clearTimeout(timer);
			a.abort();
		};
	}, [name]);
	if (saved)
		return (
			<p role="status">
				<Check /> Publicação guardada. Só você a vê até um moderador aprovar o
				lugar. Acompanhe em Minha área → Publicações.
			</p>
		);
	if (suggest)
		return (
			<>
				<button onClick={() => propose(false)}>
					<ArrowLeft /> Buscar lugar
				</button>
				<ReviewForm
					action={{ type: "suggest" }}
					onPlace={(p) => {
						choose(p);
						propose(false);
					}}
				/>
			</>
		);
	if (!place)
		return (
			<>
				<h2>Onde foi a experiência?</h2>
				<label>
					Buscar lugar
					<input
						value={name}
						onChange={(e) => search(e.target.value)}
						placeholder="Digite o nome do lugar"
					/>
				</label>
				{matches.map((p) => (
					<button className="entry" key={p.id} onClick={() => choose(p)}>
						{p.name} · {p.context}
					</button>
				))}
				<button className="primary" onClick={() => propose(true)}>
					Sugerir lugar novo
				</button>
			</>
		);
	const selected = place;
	function submit(e: FormEvent<HTMLFormElement>) {
		e.preventDefault();
		if (!photos.length) return;
		if (!preview) {
			review(true);
			e.currentTarget.closest("dialog")?.scrollTo(0, 0);
			return;
		}
		const form = new FormData(e.currentTarget);
		form.set("place", selected.id);
		if (post) form.set("id", post.id);
		form.set(
			"order",
			JSON.stringify(
				photos.map((p) => ({ alt: p.alt, url: p.file ? undefined : p.url })),
			),
		);
		for (const p of photos) if (p.file) form.append("photos", p.file);
		run(async () => {
			const result = await api<{ id: string }>("post", form);
			// Lugar ainda não aprovado: a publicação não abre para o público.
			if (selected.status === "pending") waiting(true);
			else go("posts/" + result.id);
		});
	}
	function move(i: number, delta: number) {
		const copy = [...photos];
		const [item] = copy.splice(i, 1);
		copy.splice(i + delta, 0, item);
		set(copy);
	}
	return (
		<form onSubmit={submit}>
			<h2>
				{preview
					? "Conferir publicação"
					: post
						? "Editar publicação"
						: "Nova publicação"}
			</h2>
			<strong>
				{place.name} · {place.context}
			</strong>
			<small>
				Ponto público · {place.latitude}, {place.longitude}
			</small>
			{place.status === "pending" && (
				<p role="note">
					Lugar aguardando aprovação. Só você verá esta publicação até lá.
				</p>
			)}
			{place.status === "refused" && (
				<p role="alert">
					A sugestão deste lugar foi recusada. Escolha outro lugar para
					publicar.
				</p>
			)}
			{(!post || post.place.status === "refused") && !preview && (
				<button type="button" onClick={() => choose(undefined)}>
					Trocar lugar
				</button>
			)}
			<div className="pics">
				{photos.map((p, i) => (
					<div key={p.url}>
						<img src={p.url} alt={p.alt || "Foto " + (i + 1)} />
						<small>{i === 0 ? "Capa" : "Foto " + (i + 1)}</small>
						{!preview && (
							<>
								<input
									aria-label={"Descrição da foto " + (i + 1)}
									placeholder="Descrição da foto"
									maxLength={200}
									value={p.alt}
									onChange={(e) =>
										set(
											photos.map((v, j) =>
												i === j ? { ...v, alt: e.target.value } : v,
											),
										)
									}
								/>
								<div className="actions">
									<button
										type="button"
										disabled={!i}
										aria-label="Mover para trás"
										onClick={() => move(i, -1)}
									>
										<ArrowLeft />
									</button>
									<button
										type="button"
										disabled={i === photos.length - 1}
										aria-label="Mover para frente"
										onClick={() => move(i, 1)}
									>
										<ArrowRight />
									</button>
									<button
										type="button"
										aria-label="Retirar foto"
										onClick={() => set(photos.filter((_, j) => j !== i))}
									>
										<Trash2 />
									</button>
								</div>
							</>
						)}
					</div>
				))}
			</div>
			{!preview && (
				<label>
					Fotografias ({photos.length}/10)
					<input
						type="file"
						accept="image/jpeg,image/png,image/webp"
						multiple
						disabled={photos.length >= 10}
						onChange={(e) => {
							const files = Array.from(e.target.files ?? []);
							e.target.value = "";
							if (
								files.length + photos.length > 10 ||
								files.some((f) => f.size > 5242880)
							) {
								alert("Escolha até dez fotos, cada uma com até 5 MiB.");
								return;
							}
							set([
								...photos,
								...files.map((file) => {
									const url = URL.createObjectURL(file);
									urls.current.push(url);
									return { file, url, alt: "" };
								}),
							]);
						}}
					/>
					<small>JPEG, PNG ou WebP · até 5 MiB e 32 MP por foto.</small>
				</label>
			)}
			<label>
				Título
				<input
					readOnly={preview}
					name="title"
					maxLength={160}
					defaultValue={post?.title ?? ""}
				/>
			</label>
			<label>
				Relato
				<textarea
					readOnly={preview}
					name="body"
					maxLength={4000}
					defaultValue={post?.body ?? ""}
				/>
			</label>
			<label>
				Data da experiência
				<input
					readOnly={preview}
					name="date"
					placeholder="AAAA, AAAA-MM ou AAAA-MM-DD"
					defaultValue={post?.experienceDate ?? ""}
					pattern="[0-9]{4}(-[0-9]{2}(-[0-9]{2})?)?"
				/>
			</label>
			{preview && (
				<>
					<label className="rights">
						<input type="checkbox" value="true" name="confirm" required />
						Tenho autorização para publicar essas fotos. Elas retratam uma
						experiência real, sem imagens geradas ou alterações que deturpem a
						cena.
					</label>
					<small>
						Qualquer pessoa poderá ver seu perfil, o lugar e as fotos. Confira
						se rostos e placas podem ser divulgados.
					</small>
					<button type="button" disabled={busy} onClick={() => review(false)}>
						Voltar à edição
					</button>
				</>
			)}
			{warning}
			<button className="primary" disabled={busy || !photos.length}>
				{busy
					? "Enviando…"
					: preview
						? post
							? "Salvar alterações"
							: "Publicar experiência"
						: "Conferir publicação"}
			</button>
		</form>
	);
}
type PickPlace = {
	id: string;
	name: string;
	context: string;
	latitude: number;
	longitude: number;
	status?: PlaceStatus;
};
