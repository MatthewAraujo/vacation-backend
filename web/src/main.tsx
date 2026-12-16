import { Community } from "./community";
import { Account, PublicProfile } from "./Account";
import { createRoot } from "react-dom/client";
import { useState, useEffect, useRef, useCallback } from "react";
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
} from "lucide-react";
import { MapView, type Controls } from "./MapView";
import { Dialog, Details } from "./details";
import {
	categories,
	query,
	request,
	type Collection,
	type Card,
	type Marker,
	type Bounds,
	type Result,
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
function Filters({
	category,
	change,
}: {
	category: string;
	change: (s: string) => void;
}) {
	const [open, toggle] = useState(false);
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
				aria-label={categories[category] ?? "Categorias"}
				className={"select " + (category ? "selected" : "")}
				onClick={() => toggle(!open)}
			>
				<SlidersHorizontal />
				<span>{categories[category] ?? "Categorias"}</span>
				<ChevronDown size={15} />
			</button>
			{open && (
				<div className="popover">
					{["", ...Object.keys(categories)].map((id, i) => {
						const Icon = i ? (icons[i - 1] ?? MapPin) : Layers;
						return (
							<button
								key={id}
								aria-pressed={category === id}
								onMouseDown={(e) => e.preventDefault()}
								onClick={() => {
									change(id);
									toggle(false);
									document.querySelector<HTMLButtonElement>(".select")?.focus();
								}}
							>
								<Icon />
								{categories[id] ?? "Todas as categorias"}
								{category === id && <Check />}
							</button>
						);
					})}
				</div>
			)}
		</div>
	);
}
function path() {
	return /^#\/(reset|verify)\//.test(location.hash)
		? ""
		: window.location.hash.slice(2);
}
function App() {
	const [view, setView] = useState<Bounds | null>(null),
		[category, setCategory] = useState(""),
		[cell, setCell] = useState<string>();
	const [allCards, cache] = useState<Card[]>([]),
		[markers, pins] = useState<Marker[]>([]),
		[data, display] = useState<Collection>({ items: [], nextOffset: null });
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
		display({ items: [], nextOffset: null });
		panel.current?.scrollTo(0, 0);
		const timer = setTimeout(
			() =>
				Promise.all([
					request<{ markers: Marker[] }>(
						"exploration/map?" + query(view, category),
						a.signal,
					),
					request<Collection>(
						"exploration/gallery?" + query(view, category, cell) + "&limit=20",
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
							display({ items: [], nextOffset: null });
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
	}, [view, category, cell, retry]);
	async function more() {
		if (!view || loading || data.nextOffset === null) return;
		const a = pending.current!;
		load(true);
		try {
			const page = await request<Collection>(
				"exploration/gallery?" +
					query(view, category, cell) +
					"&limit=20&offset=" +
					data.nextOffset,
				a.signal,
			);
			if (!a.signal.aborted)
				display({
					items: [...data.items, ...page.items],
					nextOffset: page.nextOffset,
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
		setCategory("");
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
						category={category}
						change={(id) => {
							setCell(undefined);
							setCategory(id);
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
					cards={cell ? allCards : data.items}
					view={view}
					onSelect={select}
					highlight={hover}
					expanded={expanded}
					toggleExpand={() => expand(!expanded)}
				/>
				<section className="gallery" aria-label="Galeria de lugares">
					<div className="gallery-top">
						<div>
							{cell && (
								<button className="back" onClick={() => setCell(undefined)}>
									<ArrowLeft /> Toda a área
								</button>
							)}
							<h1>{cell ? "Neste grupo" : "Lugares no mapa"}</h1>
							<div role="status" className="summary">
								{loading
									? "Carregando…"
									: failed
										? "Falha na consulta"
										: data.items.length +
											(data.nextOffset !== null ? "+" : "") +
											(data.items.length === 1 ? " lugar" : " lugares") +
											" nesta área"}
							</div>
						</div>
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
					<div className="scroll" ref={panel}>
						{!loading && (failed || !data.items.length) && (
							<div className="notice">
								<Compass size={32} />
								<h2>
									{failed
										? "Não foi possível carregar"
										: "Nenhum lugar nesta área"}
								</h2>
								<button
									className="primary"
									onClick={() =>
										failed
											? refresh(retry + 1)
											: category
												? setCategory("")
												: home()
									}
								>
									{failed
										? "Tentar novamente"
										: category
											? "Limpar filtro"
											: "Ver o mundo"}
								</button>
							</div>
						)}
						<div className={"cards " + (list ? "list" : "")}>
							{data.items.map((card: Card) => (
								<a
									key={card.placeId}
									className="card"
									onClick={(e) => {
										if (!e.metaKey && !e.ctrlKey && !e.shiftKey) {
											e.preventDefault();
											navigate("places/" + card.placeId);
										}
									}}
									href={"#/places/" + card.placeId}
									onMouseEnter={() => highlight(card.placeId)}
									onFocus={() => highlight(card.placeId)}
									onMouseLeave={() => highlight("")}
									onBlur={() => highlight("")}
								>
									<div className="photo">
										<img
											alt={card.alt === card.name ? "" : card.alt}
											src={card.cover}
											loading="lazy"
										/>
										<span
											className={
												card.kind === "archive" ? "archive" : "community"
											}
										>
											{card.kind === "archive" ? (
												<ImageIcon />
											) : (
												<GalleryVerticalEnd />
											)}
											{card.kind === "archive"
												? "Acervo"
												: card.publicPostCount}
										</span>
									</div>
									<div className="caption">
										<h2>{card.name}</h2>
										<p className="location">
											<MapPin />
											{card.context}
										</p>
									</div>
								</a>
							))}
						</div>
						{data.nextOffset !== null && (
							<button className="load" disabled={loading} onClick={more}>
								Carregar mais
							</button>
						)}
					</div>
				</section>
				{!gallery && (
					<div className="peek" aria-label="Prévia de lugares">
						{!loading &&
							data.items.slice(0, 6).map((c) => (
								<a key={c.placeId} href={"#/places/" + c.placeId}>
									<img src={c.cover} alt="" />
									<div>
										<strong>{c.name}</strong>
										<small>{c.context}</small>
										<small>
											{c.kind === "archive" ? "Acervo" : "Comunidade"}
										</small>
									</div>
								</a>
							))}
						{!loading && !data.items.length && (
							<button onClick={() => toggle(true)}>
								{failed
									? "Falha ao carregar. Ver galeria"
									: "Sem lugares na área. Ver opções"}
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
