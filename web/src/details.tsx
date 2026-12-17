import { Actions } from "./community";
import {
	useLayoutEffect,
	useEffect,
	useRef,
	useState,
	type ReactNode,
} from "react";
import L from "leaflet";
import {
	X,
	ChevronLeft,
	ChevronRight,
	ExternalLink,
	Map as MapIcon,
} from "lucide-react";
import { basemap } from "./basemap";
import {
	request,
	type Credit,
	type Place,
	type Post,
	type Photo,
	type Point,
	type Sort,
	categories,
} from "./model";

// page: ocupa a área abaixo do cabeçalho, como as páginas do canvas, e deixa o
// cabeçalho usável. Sem page: caixa modal sobre tudo.
export function Dialog({
	children,
	close,
	title,
	page = false,
	sheet = false,
}: {
	children: ReactNode;
	close: () => void;
	title: string;
	page?: boolean;
	// Modal que ocupa a área abaixo do cabeçalho: Publicar, Salvos e Conta.
	sheet?: boolean;
}) {
	const ref = useRef<HTMLDialogElement>(null);
	useLayoutEffect(() => {
		const dialog = ref.current!;
		const prior = document.activeElement;
		if (page) {
			dialog.show();
			dialog.focus();
		} else dialog.showModal();
		return () => {
			dialog.close();
			// Depois do commit: até lá o explorar atrás da página ainda está inerte.
			queueMicrotask(() => {
				if (prior instanceof HTMLElement && prior.isConnected)
					prior.focus({ preventScroll: true });
			});
		};
	}, [page]);
	return (
		<dialog
			ref={ref}
			aria-label={title}
			className={page ? "page" : sheet ? "sheet-dialog" : undefined}
			tabIndex={page ? -1 : undefined}
			onCancel={(e) => {
				e.preventDefault();
				close();
			}}
			onKeyDown={(e) => {
				// Página não modal: o navegador não trata Esc sozinho.
				if (page && e.key === "Escape" && !e.defaultPrevented) {
					e.preventDefault();
					close();
				}
			}}
			onClick={(e) => {
				// No sheet, o clique fora cai no cabeçalho visível: também fecha.
				if (!page && e.target === ref.current) close();
			}}
		>
			<div className="inside">
				<button aria-label="Fechar" className="close" onClick={close}>
					<X />
				</button>
				{children}
			</div>
		</dialog>
	);
}
function creditURL(license: string) {
	if (license === "CC0 1.0")
		return "https://creativecommons.org/publicdomain/zero/1.0/";
	const match = license.match(/^CC (BY(?:-SA)?) (\d\.\d)$/);
	return match
		? "https://creativecommons.org/licenses/" +
				match[1].toLowerCase() +
				"/" +
				match[2] +
				"/"
		: null;
}
const months = [
	"janeiro",
	"fevereiro",
	"março",
	"abril",
	"maio",
	"junho",
	"julho",
	"agosto",
	"setembro",
	"outubro",
	"novembro",
	"dezembro",
];
// Data parcial da experiência: "2026", "2026-09" ou "2026-09-14".
export function when(date: string) {
	const [y, m, d] = date.split("-");
	if (!m) return y;
	const month = months[Number(m) - 1] + " de " + y;
	return d ? Number(d) + " de " + month : month;
}
function coordinates(p: Point) {
	const f = (n: number) =>
		Math.abs(n).toLocaleString("pt-BR", {
			minimumFractionDigits: 4,
			maximumFractionDigits: 4,
		}) + "°";
	return (
		f(p.latitude) +
		(p.latitude < 0 ? " S, " : " N, ") +
		f(p.longitude) +
		(p.longitude < 0 ? " O" : " L")
	);
}
function Credits({ photo }: { photo: Partial<Credit> }) {
	if (!photo.origin) return null;
	const link = creditURL(photo.license ?? "");
	return (
		<>
			<a target="_blank" rel="noreferrer" href={photo.origin}>
				{photo.credit} / {photo.source} <ExternalLink size={12} />
			</a>{" "}
			·{" "}
			{link ? (
				<a target="_blank" rel="noreferrer" href={link}>
					{photo.license}
				</a>
			) : (
				photo.license
			)}
		</>
	);
}
function Slider({ images }: { images: (Photo & Partial<Credit>)[] }) {
	const [index, set] = useState(0);
	const photo = images[index] ?? images[0];
	if (!photo) return null;
	return (
		<div className="viewer">
			<div className="slider">
				<img src={photo.url} alt={photo.alt} />
				{images.length > 1 && (
					<>
						<button
							aria-label="Foto anterior"
							onClick={() => set((index + images.length - 1) % images.length)}
						>
							<ChevronLeft />
						</button>
						<button
							aria-label="Próxima foto"
							onClick={() => set((index + 1) % images.length)}
						>
							<ChevronRight />
						</button>
						<small aria-live="polite">
							{index + 1} de {images.length}
						</small>
					</>
				)}
			</div>
			{images.length > 1 && (
				<div className="thumbs">
					{images.map((p, i) => (
						<button
							key={p.url + i}
							aria-label={"Foto " + (i + 1)}
							aria-pressed={i === index}
							onClick={() => set(i)}
						>
							<img src={p.url} alt="" />
						</button>
					))}
				</div>
			)}
			{photo.origin && (
				<p className="credit">
					Acervo · <Credits photo={photo} />
				</p>
			)}
		</div>
	);
}
// Mapa pequeno do lugar, com o alfinete magenta do canvas.
function PlaceMap({ place }: { place: Point & { name: string } }) {
	const ref = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const map = L.map(ref.current!, {
			attributionControl: false,
			zoomControl: false,
			keyboard: false,
			dragging: false,
			scrollWheelZoom: false,
			doubleClickZoom: false,
			touchZoom: false,
		}).setView([place.latitude, place.longitude], 15);
		L.tileLayer(basemap.url, { maxZoom: basemap.maxZoom }).addTo(map);
		L.marker([place.latitude, place.longitude], {
			icon: L.divIcon({
				className: "place-pin",
				html: '<svg viewBox="0 0 24 24" width="40" height="40"><path d="M12 22s7-6.3 7-12a7 7 0 1 0-14 0c0 5.7 7 12 7 12z" fill="#B0126B" stroke="#fff" stroke-width="1.6"/><circle cx="12" cy="10" r="2.6" fill="#fff"/></svg>',
				iconSize: [40, 40],
				iconAnchor: [20, 38],
			}),
			interactive: false,
			keyboard: false,
		}).addTo(map);
		return () => {
			map.remove();
		};
	}, [place.latitude, place.longitude]);
	return (
		<figure className="place-map">
			<div ref={ref} role="img" aria-label={"Mapa de " + place.name} />
			<figcaption>
				© <a href={basemap.credit.href}>{basemap.credit.label}</a>
			</figcaption>
		</figure>
	);
}
export function Details({
	route,
	navigate,
	show,
	close,
}: {
	route: string;
	navigate: (r: string) => void;
	show: (p: Point) => void;
	close: () => void;
}) {
	const [data, setData] = useState<Place | Post>(),
		[error, setError] = useState(""),
		[busy, setBusy] = useState(false),
		[sort, setSort] = useState<Sort>("recent");
	// Só a página do lugar ordena; a da publicação ignora o parâmetro.
	const order =
		route.startsWith("places/") && sort === "saved" ? "sort=saved" : "";
	useEffect(() => {
		const a = new AbortController();
		request<Place | Post>(route + (order ? "?" + order : ""), a.signal)
			.then((v) => {
				if (!a.signal.aborted) setData(v);
			})
			.catch((e) => {
				if (!a.signal.aborted) setError(e.message);
			});
		return () => a.abort();
	}, [route, order]);
	if (!data)
		return (
			<p role="status" className="notice">
				{error || "Carregando…"}
			</p>
		);
	if ("photos" in data)
		return (
			<article className="sheet post-page">
				<Slider images={data.photos} />
				<div className="post-side">
					<a
						className="place-card"
						href={"#/places/" + data.place.id}
						onClick={(e) => {
							e.preventDefault();
							navigate("places/" + data.place.id);
						}}
					>
						<span className="place-card-pin" aria-hidden="true">
							<MapIcon />
						</span>
						<span>
							<strong>{data.place.name}</strong>
							<small>{data.place.context}</small>
							<em>Ver os registros deste lugar</em>
						</span>
					</a>
					<h2>{data.title || data.place.name}</h2>
					{data.body && <p className="story">{data.body}</p>}
					<dl className="facts">
						{data.experienceDate && (
							<div>
								<dt>Experiência</dt>
								<dd>{when(data.experienceDate)}</dd>
							</div>
						)}
						<div>
							<dt>Publicado em</dt>
							<dd>
								{new Date(data.publishedAt).toLocaleDateString("pt-BR", {
									day: "numeric",
									month: "long",
									year: "numeric",
								})}
							</dd>
						</div>
					</dl>
					<a
						className="author"
						href={"#/profiles/" + encodeURIComponent(data.username)}
					>
						<span className="avatar" aria-hidden="true">
							{data.username.slice(0, 1).toUpperCase()}
						</span>
						@{data.username}
					</a>
					<Actions post={data} />
				</div>
			</article>
		);
	const place = data;
	async function more() {
		setBusy(true);
		try {
			const page = await request<Place>(
				route + "?offset=" + place.nextOffset + (order ? "&" + order : ""),
			);
			setData({
				...page,
				posts: place.posts.concat(page.posts),
				archive: place.archive.concat(page.archive),
			});
		} catch {
			setError("Falha ao carregar. Tente novamente.");
		} finally {
			setBusy(false);
		}
	}
	const trail = place.context.split(", ").reverse();
	return (
		<article className="sheet place-page">
			<div className="place-top">
				<div className="place-head">
					<nav aria-label="Caminho" className="crumbs">
						<button onClick={close}>Mundo</button>
						{trail.map((t) => (
							<span key={t}>{t}</span>
						))}
						<span aria-current="page">{place.name}</span>
					</nav>
					<h2>{place.name}</h2>
					<p className="location">{place.context}</p>
					<p className="coords-text">{coordinates(place)}</p>
					{place.categories.length > 0 && (
						<ul className="tags" aria-label="Categorias">
							{place.categories.map((c) => (
								<li key={c}>{categories[c] || c}</li>
							))}
						</ul>
					)}
					<div className="place-buttons">
						<button className="outline" onClick={() => show(place)}>
							<MapIcon /> Ver no mapa
						</button>
						<Actions place={place} />
					</div>
				</div>
				<PlaceMap place={place} />
			</div>
			{place.wikipedia && (
				<section className="wiki" aria-label="Da Wikipédia">
					<h3>Da Wikipédia</h3>
					<p>{place.wikipedia.extract}</p>
					<p className="credit">
						Texto de{" "}
						<a href={place.wikipedia.url}>
							“{place.wikipedia.title}”, na Wikipédia
						</a>
						, sob{" "}
						<a href="https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br">
							{place.wikipedia.license}
						</a>
						.
					</p>
				</section>
			)}
			{place.posts.length > 0 && (
				<section className="records" aria-label="Experiências">
					<div className="records-head">
						<h3>Experiências</h3>
						{(place.posts.length > 1 || place.nextOffset !== null) && (
							<div
								className="segmented"
								role="group"
								aria-label="Ordenar experiências"
							>
								{(
									[
										["recent", "Mais recentes"],
										["saved", "Mais salvos"],
									] as const
								).map(([value, label]) => (
									<button
										key={value}
										aria-pressed={sort === value}
										onClick={() => setSort(value)}
									>
										{label}
									</button>
								))}
							</div>
						)}
					</div>
					<div className="grid">
						{place.posts.map((p) => (
							<button
								className="post"
								key={p.id}
								onClick={() => navigate("posts/" + p.id)}
							>
								<img src={p.cover} alt={p.alt} />
								<strong>{p.title ?? "Experiência"}</strong>
								<small>
									@{p.username}
									{p.experienceDate ? " · " + when(p.experienceDate) : ""}
								</small>
							</button>
						))}
					</div>
				</section>
			)}
			{place.archive.length > 0 && (
				<section className="records" aria-label="Acervo">
					<h3>Acervo</h3>
					<div className="grid">
						{place.archive.map((a) => (
							<figure key={a.url}>
								<img src={a.url} alt={a.alt} loading="lazy" />
								<figcaption className="credit">
									<Credits photo={a} />
								</figcaption>
							</figure>
						))}
					</div>
				</section>
			)}
			{place.nextOffset !== null && (
				<button className="outline load" disabled={busy} onClick={more}>
					Carregar mais
				</button>
			)}
			{error && <p role="alert">{error}</p>}
			{place.origin === "osm" && (
				<p className="credit">
					Dados do lugar ©{" "}
					<a href="https://www.openstreetmap.org/copyright">
						colaboradores do OpenStreetMap
					</a>
					, sob a ODbL.
				</p>
			)}
		</article>
	);
}
