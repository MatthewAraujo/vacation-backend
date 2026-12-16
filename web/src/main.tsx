import { Community } from "./community";
import { Account, PublicProfile } from "./Account";
import { createRoot } from "react-dom/client";
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
	Search,
	X,
	MapPin,
	Layers,
	Image as ImageIcon,
	GalleryVerticalEnd,
	ChevronDown,
	Landmark,
	Waves,
	Trees,
	Building2,
	Palette,
	Check,
	Coffee,
	LayoutGrid,
	List,
	Info,
	Map as MapIcon,
	ArrowLeft,
	Compass,
	SlidersHorizontal,
	Bookmark,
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
import "@fontsource-variable/dm-sans/index.css";
import "@fontsource-variable/manrope/index.css";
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
				placeholder="Busque países, cidades ou lugares"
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
const icons = [Trees, Building2, Palette, Landmark, Waves, Coffee];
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
function Filters({
	filter,
	change,
}: {
	filter: Filter;
	change: (f: Filter) => void;
}) {
	const [open, toggle] = useState(false);
	const label = [
		categories[filter.category] ?? "Categorias",
		filter.year,
		filter.few && "até 3 registros",
	]
		.filter(Boolean)
		.join(" · ");
	return (
		<div
			className="filter"
			onKeyDown={(e) => {
				if (e.key === "Escape") {
					toggle(false);
					e.currentTarget.querySelector("button")?.focus();
				}
			}}
			onBlur={(e) => {
				if (!e.currentTarget.contains(e.relatedTarget)) toggle(false);
			}}
		>
			<button
				aria-expanded={open}
				aria-label={label}
				className={
					"select " +
					(filter.category || filter.year || filter.few ? "selected" : "")
				}
				onClick={() => toggle(!open)}
			>
				<SlidersHorizontal />
				<span>{label}</span>
				<ChevronDown size={15} />
			</button>
			{open && (
				<div className="popover">
					{["", ...Object.keys(categories)].map((id, i) => {
						const Icon = i ? (icons[i - 1] ?? MapPin) : Layers;
						return (
							<button
								key={id}
								aria-pressed={filter.category === id}
								onMouseDown={(e) => e.preventDefault()}
								onClick={() => {
									change({ ...filter, category: id });
									toggle(false);
									document.querySelector<HTMLButtonElement>(".select")?.focus();
								}}
							>
								<Icon />
								{categories[id] ?? "Todas as categorias"}
								{filter.category === id && <Check />}
							</button>
						);
					})}
					<div className="more-filters">
						<label>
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
					</div>
				</div>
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
	const [expanded, expand] = useState(false),
		[gallery, toggle] = useState(false),
		[list, layout] = useState(false),
		[hover, highlight] = useState(""),
		[route, setRoute] = useState(path);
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
	function select(m: Marker) {
		if (m.cell) {
			setCell(m.cell);
			expand(false);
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
		expand(false);
	}
	return (
		<>
			<header>
				<button
					className="logo"
					onClick={home}
					aria-label="Vacation, voltar ao mundo"
				>
					<img src="/mark.svg" alt="" />
					Vacation
				</button>
				<div className="tools">
					<SearchBox select={center} />
					<Filters
						filter={filter}
						change={(f) => {
							setCell(undefined);
							setFilter(f);
						}}
					/>
				</div>
				<div className="account-nav">
					<button
						className="about"
						aria-label="Sobre o Vacation"
						onClick={() => navigate("sobre")}
					>
						<Info />
						<span>Sobre</span>
					</button>
					<Community />
					<Account />
				</div>
			</header>
			<main
				className={
					(expanded ? "expanded " : "") + (gallery ? "gallery-active" : "")
				}
			>
				<MapView
					onMove={move}
					controls={controls}
					markers={markers}
					cards={mapPlaces}
					view={view}
					onSelect={select}
					highlight={hover}
					expanded={expanded}
					toggleExpand={() => expand(!expanded)}
				/>
				<section className="gallery" aria-label="Registros no mapa">
					<div className="gallery-top">
						<div>
							{cell && (
								<button className="back" onClick={() => setCell(undefined)}>
									<ArrowLeft /> Toda a área
								</button>
							)}
							<h1>{cell ? "Neste grupo" : "Registros no mapa"}</h1>
							<div role="status" className="summary">
								{loading
									? "Carregando…"
									: failed
										? "Falha na consulta"
										: plural(data.total, "registro", "registros") +
											" em " +
											plural(data.places, "lugar", "lugares")}
							</div>
						</div>
						<div className="list-tools">
							<label className="sort">
								Ordenar por
								<select
									value={sort}
									onChange={(e) => setSort(e.target.value as Sort)}
								>
									<option value="recent">Mais recentes</option>
									<option value="saved">Mais salvos</option>
								</select>
							</label>
							<div className="layout">
							<button
								aria-label="Grade"
								aria-pressed={!list}
								onClick={() => layout(false)}
							>
								<LayoutGrid />
							</button>
							<button
								aria-label="Lista"
								aria-pressed={list}
								onClick={() => layout(true)}
							>
								<List />
							</button>
							</div>
						</div>
					</div>
					<div className="scroll" ref={panel}>
						{!loading && (failed || !data.items.length) && (
							<div className="notice">
								<Compass size={32} />
								<h2>
									{failed
										? "Não foi possível carregar"
										: "Nenhum registro nesta área"}
								</h2>
								<button
									className="primary"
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
						<div className={"cards " + (list ? "list" : "")}>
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
										{item.kind === "archive" ? (
											<span className="archive">
												<ImageIcon />
												Acervo
											</span>
										) : (
											<span className="community">
												<Bookmark />
												{item.saves}
												<span className="sr-only">
													{item.saves === 1 ? " pessoa salvou" : " pessoas salvaram"}
												</span>
											</span>
										)}
									</div>
									<div className="caption">
										<h2>{item.title ?? item.name}</h2>
										<p className="location">
											<MapPin />
											{item.title ? item.name : item.context}
										</p>
										<p className="meta">
											{item.kind === "post"
												? "@" +
													item.username +
													(item.experienceDate
														? " · " + item.experienceDate
														: "")
												: item.attribution?.credit}
										</p>
									</div>
								</a>
							))}
						</div>
						{data.nextOffset !== null && (
							<button className="load" disabled={loading} onClick={more}>
								Carregar mais registros
							</button>
						)}
					</div>
				</section>
				{!gallery && (
					<div className="peek" aria-label="Prévia dos registros">
						{!loading &&
							data.items.slice(0, 6).map((i) => (
								<a key={i.kind + i.id} href={"#/" + target(i)}>
									<img src={i.cover} alt="" />
									<div>
										<strong>{i.title ?? i.name}</strong>
										<small>{i.title ? i.name : i.context}</small>
										<small>
											{i.kind === "archive" ? "Acervo" : "@" + i.username}
										</small>
									</div>
								</a>
							))}
						{!loading && !data.items.length && (
							<button onClick={() => toggle(true)}>
								{failed
									? "Falha ao carregar. Ver galeria"
									: "Sem registros na área. Ver opções"}
							</button>
						)}
					</div>
				)}
				<button
					className="switch"
					onClick={() => {
						expand(false);
						toggle(!gallery);
					}}
				>
					{gallery ? <MapIcon /> : <LayoutGrid />}
					{gallery ? "Ver mapa" : "Galeria"}
				</button>
			</main>
			{route && (
				<Dialog
					title={route === "sobre" ? "Sobre o Vacation" : "Detalhes"}
					close={close}
				>
					{route === "sobre" ? (
						<div className="copy">
							<h2>Sobre o Vacation</h2>
							<p>
								Descubra lugares pelas fotos de quem esteve lá. Mova o mapa ou
								pesquise um destino. Os números agrupam publicações da
								comunidade em verde e lugares de acervo em azul.
							</p>
							<p>
								A demonstração usa fotos do Wikimedia Commons. Abra cada lugar
								para consultar autoria, fonte e licença. As fotos de acervo não
								representam relatos da comunidade.
							</p>
							<p>
								Mapa global de Natural Earth. Ao aproximar, o navegador carrega
								o mapa da região visível do OpenStreetMap. Não solicitamos sua
								localização.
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
		</>
	);
}
createRoot(document.getElementById("root")!).render(<App />);
