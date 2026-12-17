import { Community } from "./community";
import { Account, PublicProfile } from "./Account";
import { createRoot } from "react-dom/client";
import {
	useState,
	useEffect,
	useLayoutEffect,
	useRef,
	useCallback,
	useMemo,
} from "react";
import {
	Search,
	X,
	MapPin,
	Image as ImageIcon,
	Landmark,
	Umbrella,
	Leaf,
	Utensils,
	Palette,
	Coffee,
	LayoutGrid,
	Map as MapIcon,
	ArrowLeft,
	Compass,
	SlidersHorizontal,
	Bookmark,
	Star,
	TreePine,
	BedDouble,
	Footprints,
	Castle,
} from "lucide-react";
import { MapView, type Controls } from "./MapView";
import { Dialog, Details } from "./details";
import {
	categories,
	noFilter,
	query,
	request,
	type Entry,
	type Feed,
	type Filter,
	type Marker,
	type Bounds,
	type Result,
	type Sort,
} from "./model";
import "@fontsource-variable/archivo/wdth.css";
import "leaflet/dist/leaflet.css";
import "./style.css";

const resultTypes = {
	country: "País",
	city: "Cidade",
	neighborhood: "Bairro",
	place: "Lugar",
};
function SearchBox({ select }: { select: (p: Result) => void }) {
	const [term, set] = useState(""),
		[rows, setRows] = useState<Result[]>([]),
		[status, setStatus] = useState(""),
		[open, toggle] = useState(false),
		[active, focus] = useState(-1);
	const ref = useRef<HTMLInputElement>(null);
	useEffect(() => {
		const a = new AbortController();
		setRows([]);
		focus(-1);
		if (!term.trim()) {
			setStatus("");
			return;
		}
		setStatus("Buscando…");
		const timer = setTimeout(
			() =>
				request<{ items: Result[] }>(
					"search?q=" + encodeURIComponent(term.trim()),
					a.signal,
				)
					.then(({ items }) => {
						if (!a.signal.aborted) {
							setRows(items);
							setStatus(items.length ? "" : "Nenhum resultado");
						}
					})
					.catch(() => {
						if (!a.signal.aborted) setStatus("Busca indisponível");
					}),
			220,
		);
		return () => {
			clearTimeout(timer);
			a.abort();
		};
	}, [term]);
	function choose(row: Result) {
		select(row);
		set("");
		toggle(false);
		ref.current?.blur();
	}
	useEffect(() => {
		const shortcut = (e: KeyboardEvent) => {
			if (
				e.key === "/" &&
				document.activeElement !== ref.current &&
				!document.querySelector("dialog[open]")
			) {
				e.preventDefault();
				ref.current?.focus();
			}
		};
		window.addEventListener("keydown", shortcut);
		return () => window.removeEventListener("keydown", shortcut);
	}, []);
	const visible = open && !!term.trim();
	return (
		<div
			className="search"
			onBlur={(e) => {
				if (!e.currentTarget.contains(e.relatedTarget)) toggle(false);
			}}
		>
			<Search />
			<input
				ref={ref}
				placeholder="País, cidade, bairro ou lugar"
				role="combobox"
				aria-label="Buscar no mapa"
				maxLength={256}
				aria-expanded={visible}
				aria-controls="matches"
				aria-autocomplete="list"
				aria-activedescendant={
					visible && active >= 0 ? "item" + active : undefined
				}
				value={term}
				onFocus={() => toggle(true)}
				onChange={(e) => {
					setRows([]);
					focus(-1);
					set(e.target.value);
					toggle(true);
				}}
				onKeyDown={(e) => {
					if (e.key === "Escape") {
						toggle(false);
						focus(-1);
					}
					if (e.key === "Enter" && visible && rows.length) {
						// Sem isto o Enter chega ao botão Fechar da ficha recém-aberta.
						e.preventDefault();
						choose(rows[Math.max(active, 0)]);
					}
					if (e.key === "ArrowDown" || e.key === "ArrowUp") {
						e.preventDefault();
						toggle(true);
						const next =
							active < 0 && e.key === "ArrowUp"
								? rows.length - 1
								: Math.max(
										0,
										Math.min(
											rows.length - 1,
											active + (e.key === "ArrowUp" ? -1 : 1),
										),
									);
						if (rows.length) {
							focus(next);
							document
								.getElementById("item" + next)
								?.scrollIntoView({ block: "nearest" });
						}
					}
				}}
			/>
			{term ? (
				<button
					aria-label="Limpar busca"
					onClick={() => {
						set("");
						ref.current?.focus();
					}}
				>
					<X />
				</button>
			) : (
				<kbd>/</kbd>
			)}
			<span className="search-announcement" role="status" aria-live="polite">
				{visible
					? status ||
						(rows.length === 1 ? "Um resultado" : rows.length + " resultados")
					: ""}
			</span>
			<div
				className="popover"
				id="matches"
				role="listbox"
				aria-label="Resultados"
				hidden={!visible}
			>
				{status && <p role="presentation">{status}</p>}
				{rows.map((r, i) => (
					<button
						key={r.kind + r.id}
						id={"item" + i}
						role="option"
						tabIndex={-1}
						aria-selected={i === active}
						onMouseDown={(e) => e.preventDefault()}
						onClick={() => choose(r)}
					>
						<MapPin />
						<span className="result-name">
							{r.name}
							<small>
								{resultTypes[r.kind]}
								{r.context ? " · " + r.context : ""}
							</small>
						</span>
					</button>
				))}
			</div>
		</div>
	);
}
const icons: Record<string, typeof Leaf> = {
	nature: Leaf,
	architecture: Landmark,
	culture: Palette,
	history: Castle,
	beach: Umbrella,
	cafes: Coffee,
	food: Utensils,
	sights: Star,
	parks: TreePine,
	stays: BedDouble,
	trails: Footprints,
	hidden: Compass,
};
// Categorias à mostra sobre o mapa, como no canvas; as demais ficam em Filtros.
const quick = [
	"nature",
	"food",
	"culture",
	"architecture",
	"beach",
	"trails",
	"hidden",
];
// Anos de hoje (calendário de Brasília) até 1950, para o filtro de ano da experiência.
const thisYear = Number(
	new Intl.DateTimeFormat("en-CA", {
		timeZone: "America/Sao_Paulo",
		year: "numeric",
	}).format(new Date()),
);
const years = Array.from({ length: thisYear - 1949 }, (_, i) =>
	String(thisYear - i),
);
function Chip({
	id,
	filter,
	change,
}: {
	id: string;
	filter: Filter;
	change: (f: Filter) => void;
}) {
	const Icon = icons[id] ?? MapPin;
	const on = filter.category === id;
	return (
		<button
			className="chip"
			aria-pressed={on}
			onClick={() => change({ ...filter, category: on ? "" : id })}
		>
			<Icon />
			<span>{categories[id]}</span>
		</button>
	);
}
function Filters({
	filter,
	change,
}: {
	filter: Filter;
	change: (f: Filter) => void;
}) {
	const [open, toggle] = useState(false);
	const opener = useRef<HTMLButtonElement>(null);
	const extra = [filter.year, filter.few && "até 3 registros"].filter(Boolean);
	function close() {
		toggle(false);
		opener.current?.focus();
	}
	return (
		<div
			className="chips"
			onKeyDown={(e) => {
				if (e.key === "Escape" && open) {
					e.stopPropagation();
					close();
				}
			}}
		>
			<div className="chip-row">
				{quick
					.filter((id) => categories[id])
					.map((id) => (
						<Chip key={id} id={id} filter={filter} change={change} />
					))}
				<button
					ref={opener}
					className="chip dark"
					aria-expanded={open}
					onClick={() => toggle(!open)}
				>
					<SlidersHorizontal />
					<span>Filtros</span>
					{extra.length > 0 && (
						<>
							<span className="sr-only">{" · " + extra.join(" · ")}</span>
							<b aria-hidden="true">{extra.length}</b>
						</>
					)}
				</button>
			</div>
			{open && (
				<section className="filter-panel" aria-label="Todos os filtros">
					<h2>Filtrar o mapa</h2>
					<div className="chip-wrap">
						{Object.keys(categories).map((id) => (
							<Chip key={id} id={id} filter={filter} change={change} />
						))}
					</div>
					<label className="field-row">
						Ano da experiência
						<select
							value={filter.year}
							onChange={(e) => change({ ...filter, year: e.target.value })}
						>
							<option value="">Qualquer ano</option>
							{years.map((y) => (
								<option key={y}>{y}</option>
							))}
						</select>
					</label>
					<label className="check">
						<input
							type="checkbox"
							checked={filter.few}
							onChange={(e) => change({ ...filter, few: e.target.checked })}
						/>
						Só lugares com até 3 registros
					</label>
					<div className="panel-actions">
						<button className="ghost" onClick={() => change(noFilter)}>
							Limpar
						</button>
						<button className="accent" onClick={close}>
							Ver resultado
						</button>
					</div>
				</section>
			)}
		</div>
	);
}
// Um item por lugar, para os rótulos e grupos do mapa.
function placesOf(items: Entry[]) {
	const seen = new Map<string, Entry>();
	for (const i of items) if (!seen.has(i.placeId)) seen.set(i.placeId, i);
	return [...seen.values()];
}
function target(i: Entry) {
	return i.kind === "post" ? "posts/" + i.id : "places/" + i.placeId;
}
function plural(n: number, one: string, many: string) {
	return n + " " + (n === 1 ? one : many);
}
const empty: Feed = { total: 0, places: 0, items: [], nextOffset: null };
function path() {
	return /^#\/(reset|verify)\//.test(location.hash)
		? ""
		: window.location.hash.slice(2);
}
function App() {
	const [view, setView] = useState<Bounds | null>(null),
		[filter, setFilter] = useState<Filter>(noFilter),
		[sort, setSort] = useState<Sort>("recent"),
		[cell, setCell] = useState<string>();
	const [allItems, cache] = useState<Entry[]>([]),
		[markers, pins] = useState<Marker[]>([]),
		[data, display] = useState<Feed>(empty);
	const filtered = Boolean(filter.category || filter.year || filter.few);
	const mapPlaces = useMemo(
		() => placesOf(cell ? allItems : data.items),
		[cell, allItems, data.items],
	);
	const [loading, load] = useState(true),
		[failed, fail] = useState(false),
		[retry, refresh] = useState(0);
	const [gallery, toggle] = useState(false),
		[hover, highlight] = useState(""),
		[region, name] = useState(""),
		[route, setRoute] = useState(path);
	// Mundo e país: faixa de registros sob o mapa. Cidade e lugar: coluna à esquerda.
	const wide = (view?.zoom ?? 0) < 5;
	const controls = useRef<Controls | null>(null),
		panel = useRef<HTMLDivElement>(null),
		pending = useRef<AbortController | null>(null);
	const move = useCallback((next: Bounds) => {
		setView(next);
		setCell(undefined);
	}, []);
	useEffect(() => {
		const update = () => setRoute(path());
		window.addEventListener("hashchange", update);
		return () => window.removeEventListener("hashchange", update);
	}, []);
	function navigate(r: string) {
		history.pushState(null, "", "#/" + r);
		setRoute(r);
	}
	function close() {
		history.replaceState(null, "", location.pathname + location.search);
		setRoute("");
	}
	function center(p: Result) {
		toggle(false);
		setCell(undefined);
		if (p.kind !== "place") name(p.name);
		if (p.kind === "place") navigate("places/" + p.id);
		else
			controls.current?.go(
				p,
				p.kind === "country" ? 4 : p.kind === "city" ? 11 : 14,
			);
	}
	useEffect(() => {
		if (!view) return;
		const a = new AbortController();
		pending.current = a;
		load(true);
		fail(false);
		highlight("");
		display(empty);
		panel.current?.scrollTo(0, 0);
		const timer = setTimeout(
			() =>
				Promise.all([
					request<{ markers: Marker[] }>(
						"exploration/map?" + query(view, filter),
						a.signal,
					),
					request<Feed>(
						"exploration/feed?" +
							query(view, filter, { cell, sort }) +
							"&limit=20",
						a.signal,
					),
				])
					.then(([m, g]) => {
						if (!a.signal.aborted) {
							pins(m.markers);
							display(g);
							if (!cell) cache(g.items);
						}
					})
					.catch(() => {
						if (!a.signal.aborted) {
							pins([]);
							display(empty);
							fail(true);
						}
					})
					.finally(() => {
						if (!a.signal.aborted) load(false);
					}),
			80,
		);
		return () => {
			clearTimeout(timer);
			a.abort();
		};
	}, [view, filter, cell, sort, retry]);
	async function more() {
		if (!view || loading || data.nextOffset === null) return;
		const a = pending.current!;
		load(true);
		try {
			const page = await request<Feed>(
				"exploration/feed?" +
					query(view, filter, { cell, sort }) +
					"&limit=20&offset=" +
					data.nextOffset,
				a.signal,
			);
			if (!a.signal.aborted)
				display({
					...page,
					items: [...data.items, ...page.items],
				});
		} catch {
			if (!a.signal.aborted) fail(true);
		} finally {
			if (!a.signal.aborted) load(false);
		}
	}
	const scrolled = useRef(0);
	useLayoutEffect(() => {
		if (gallery && panel.current) panel.current.scrollTop = scrolled.current;
	}, [gallery]);
	function select(m: Marker) {
		if (m.cell) {
			scrolled.current = 0;
			setCell(m.cell);
			toggle(true);
			requestAnimationFrame(() =>
				document.querySelector<HTMLButtonElement>(".back")?.focus(),
			);
		} else if (m.placeId) navigate("places/" + m.placeId);
	}
	useEffect(() => {
		const reload = () => refresh((n) => n + 1);
		window.addEventListener("refresh-map", reload);
		return () => window.removeEventListener("refresh-map", reload);
	}, []);
	function home() {
		setFilter(noFilter);
		setCell(undefined);
		controls.current?.world();
		toggle(false);
		name("");
	}
	useEffect(() => {
		if (wide) name("");
	}, [wide]);
	// Altura do cabeçalho para as telas que abrem abaixo dele (Publicar, Salvos, Conta).
	const head = useRef<HTMLElement>(null);
	useLayoutEffect(() => {
		const el = head.current!;
		const watch = new ResizeObserver(() =>
			document.documentElement.style.setProperty(
				"--header",
				el.offsetHeight + "px",
			),
		);
		watch.observe(el);
		return () => watch.disconnect();
	}, []);
	return (
		<>
			<header ref={head}>
				<button
					className="logo"
					onClick={() => {
						if (route) close();
						home();
					}}
					aria-label="Vacation, voltar ao mundo"
				>
					<img src="/mark.svg" alt="" />
					<span>Vacation</span>
				</button>
				<SearchBox select={center} />
				<nav aria-label="Principal" className="main-nav">
					<button
						className="nav-link"
						aria-current={route ? undefined : "page"}
						onClick={() => {
							if (route) close();
							toggle(false);
						}}
					>
						<MapIcon className="tab-icon" />
						Explorar
					</button>
					<Community />
					{/* No celular, a navegação vira a barra de abas de baixo. */}
					<Account />
				</nav>
			</header>
			<main
				className={
					(wide ? "at-wide " : "at-close ") + (gallery ? "gallery-active" : "")
				}
			>
				{/* Com uma página aberta, o explorar fica atrás dela e fora do teclado. */}
				<div className="explore" inert={!!route}>
					<MapView
						onMove={move}
						controls={controls}
						markers={markers}
						cards={mapPlaces}
						view={view}
						onSelect={select}
						highlight={hover}
						about={() => navigate("sobre")}
					/>
					<Filters
						filter={filter}
						change={(f) => {
							setCell(undefined);
							setFilter(f);
						}}
					/>
					<section className="gallery" aria-label="Registros no mapa">
						<div className="gallery-top">
							{cell && (
								<button className="back" onClick={() => setCell(undefined)}>
									<ArrowLeft /> Toda a área
								</button>
							)}
							<h1>
								{cell
									? "Neste grupo"
									: wide
										? "O mundo, visto por quem esteve em cada lugar"
										: region || "Nesta área do mapa"}
							</h1>
							<div className="gallery-meta">
								<p role="status" className="summary">
									{loading ? (
										"Carregando…"
									) : failed ? (
										"Falha na consulta"
									) : (
										<>
											<strong>
												{plural(data.total, "registro", "registros")} em{" "}
												{plural(data.places, "lugar", "lugares")}
											</strong>
											{wide &&
												" nesta região do mapa. Explore sem criar conta."}
										</>
									)}
								</p>
								<select
									className="sort"
									aria-label="Ordenar por"
									value={sort}
									onChange={(e) => setSort(e.target.value as Sort)}
								>
									<option value="recent">Mais recentes</option>
									<option value="saved">Mais salvos</option>
								</select>
							</div>
						</div>
						<div className="scroll" ref={panel}>
							{!loading && (failed || !data.items.length) && (
								<div className="notice">
									<h2>
										{failed
											? "Não foi possível carregar"
											: "Nenhum registro nesta área"}
									</h2>
									<button
										className="outline"
										onClick={() =>
											failed
												? refresh(retry + 1)
												: filtered
													? setFilter(noFilter)
													: home()
										}
									>
										{failed
											? "Tentar novamente"
											: filtered
												? "Limpar filtros"
												: "Ver o mundo"}
									</button>
								</div>
							)}
							<div className="cards">
								{data.items.map((item) => (
									<a
										key={item.kind + item.id}
										className="card"
										onClick={(e) => {
											if (!e.metaKey && !e.ctrlKey && !e.shiftKey) {
												e.preventDefault();
												navigate(target(item));
											}
										}}
										href={"#/" + target(item)}
										onMouseEnter={() => highlight(item.placeId)}
										onFocus={() => highlight(item.placeId)}
										onMouseLeave={() => highlight("")}
										onBlur={() => highlight("")}
									>
										<div className="photo">
											<img
												alt={item.alt === item.name ? "" : item.alt}
												src={item.cover}
												loading="lazy"
											/>
											<span className="badge">
												{item.kind === "archive" ? (
													<>
														<ImageIcon />
														Acervo
													</>
												) : (
													<>
														<Bookmark />
														{item.saves}
														<span className="sr-only">
															{item.saves === 1
																? " pessoa salvou"
																: " pessoas salvaram"}
														</span>
													</>
												)}
											</span>
										</div>
										<div className="caption">
											{item.title && (
												<span className="place-name">{item.name}</span>
											)}
											<h2>{item.title ?? item.name}</h2>
											<p className="meta">
												{item.kind === "post"
													? "@" +
														item.username +
														(item.experienceDate
															? " · " + item.experienceDate
															: "")
													: item.context}
											</p>
											{item.kind === "archive" && item.attribution && (
												<p className="meta">{item.attribution.credit}</p>
											)}
										</div>
									</a>
								))}
							</div>
							{data.nextOffset !== null && (
								<button
									className="load outline"
									disabled={loading}
									onClick={more}
								>
									Carregar mais registros
								</button>
							)}
						</div>
					</section>
					<button
						className="switch"
						onClick={() => {
							// No celular, o painel recolhido mostra outra disposição da lista:
							// guarda a rolagem para voltar ao mesmo ponto na galeria.
							if (gallery) scrolled.current = panel.current?.scrollTop ?? 0;
							toggle(!gallery);
						}}
					>
						{gallery ? <MapIcon /> : <LayoutGrid />}
						{gallery ? "Ver mapa" : "Galeria"}
					</button>
				</div>
				{route && (
					<Dialog
						title={route === "sobre" ? "Sobre o Vacation" : "Detalhes"}
						close={close}
						page
					>
						{route === "sobre" ? (
							<div className="sheet copy">
								<h2>Sobre o Vacation</h2>
								<p>
									Descubra lugares pelas fotos de quem esteve lá. Mova o mapa ou
									pesquise um destino. Os números mostram quantos registros há
									em cada ponto: publicações da comunidade e fotos de acervo.
								</p>
								<p>
									A demonstração usa fotos do Wikimedia Commons. Abra cada lugar
									para consultar autoria, fonte e licença. As fotos de acervo
									não representam relatos da comunidade.
								</p>
								<p>
									Mapa global de Natural Earth. Ao aproximar, o navegador
									carrega o mapa da região visível do OpenStreetMap. Não
									solicitamos sua localização.
								</p>
								<p>
									Muitos lugares vêm do OpenStreetMap, © colaboradores do
									OpenStreetMap. A tabela de lugares é aberta:{" "}
									<a href="/api/data/places.geojson" download>
										baixe a base de lugares
									</a>{" "}
									(GeoJSON, licença{" "}
									<a href="https://opendatacommons.org/licenses/odbl/1-0/">
										ODbL
									</a>
									). Contas, publicações e fotos não fazem parte dela.
								</p>
							</div>
						) : /^profiles\/[^/?#]+$/.test(route) ? (
							<PublicProfile key={route} username={route.slice(9)} />
						) : /^(places|posts)\/[^/?#]+$/.test(route) ? (
							<Details
								key={route + retry}
								route={route}
								navigate={navigate}
								close={() => {
									close();
									home();
								}}
								show={(p) => {
									close();
									toggle(false);
									controls.current?.go(p, 14);
								}}
							/>
						) : (
							<p className="notice">Página indisponível.</p>
						)}
					</Dialog>
				)}
			</main>
		</>
	);
}
createRoot(document.getElementById("root")!).render(<App />);
