import { Actions } from "./community";
import {
	useLayoutEffect,
	useEffect,
	useRef,
	useState,
	type ReactNode,
} from "react";
import {
	X,
	MapPin,
	ArrowLeft,
	ChevronLeft,
	ChevronRight,
	ExternalLink,
	Map as MapIcon,
} from "lucide-react";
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

export function Dialog({
	children,
	close,
	title,
}: {
	children: ReactNode;
	close: () => void;
	title: string;
}) {
	const ref = useRef<HTMLDialogElement>(null);
	useLayoutEffect(() => {
		const dialog = ref.current!;
		const prior = document.activeElement;
		dialog.showModal();
		return () => {
			dialog.close();
			if (prior instanceof HTMLElement) prior.focus({ preventScroll: true });
		};
	}, []);
	return (
		<dialog
			ref={ref}
			aria-label={title}
			onCancel={(e) => {
				e.preventDefault();
				close();
			}}
			onClick={(e) => {
				if (e.target === ref.current) close();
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
function Slider({ images }: { images: (Photo & Partial<Credit>)[] }) {
	const [index, set] = useState(0);
	const photo = images[index] ?? images[0];
	if (!photo) return null;
	const link = creditURL(photo.license ?? "");
	return (
		<>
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
							{index + 1} / {images.length}
						</small>
					</>
				)}
			</div>
			{photo.origin && (
				<p className="credit">
					Acervo ·{" "}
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
				</p>
			)}
		</>
	);
}
export function Details({
	route,
	navigate,
	show,
}: {
	route: string;
	navigate: (r: string) => void;
	show: (p: Point) => void;
}) {
	const [data, setData] = useState<Place | Post>(),
		[error, setError] = useState(""),
		[busy, setBusy] = useState(false),
		[sort, setSort] = useState<Sort>("recent");
	// Só a página do lugar ordena; a da publicação ignora o parâmetro.
	const order = route.startsWith("places/") && sort === "saved" ? "sort=saved" : "";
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
			<>
				<Slider images={data.photos} />
				<div className="copy">
					<button onClick={() => navigate("places/" + data.place.id)}>
						<ArrowLeft /> {data.place.name}
					</button>
					<h2>{data.title || data.place.name}</h2>
					<p>
						<a href={"#/profiles/" + encodeURIComponent(data.username)}>
							@{data.username}
						</a>
					</p>
					<p>{data.body}</p>
					<Actions post={data} />
					{data.experienceDate && <p>Experiência em {data.experienceDate}</p>}
					<p>
						Publicado em{" "}
						{new Date(data.publishedAt).toLocaleDateString("pt-BR")}
					</p>
				</div>
			</>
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
	return (
		<>
			{place.posts[0] ? (
				<Slider
					images={[{ url: place.posts[0].cover, alt: place.posts[0].alt }]}
				/>
			) : (
				<Slider images={place.archive} />
			)}
			<div className="copy">
				<div className="eyebrow">
					{place.categories.map((c) => categories[c] || c).join(" · ")}
				</div>
				<h2>{place.name}</h2>
				<p className="location">
					<MapPin /> {place.context}
				</p>
				<button className="primary" onClick={() => show(place)}>
					<MapIcon /> Ver no mapa
				</button>
				<Actions place={place} />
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
					<>
						<h3>Experiências</h3>
						{(place.posts.length > 1 || place.nextOffset !== null) && (
							<div className="actions" role="group" aria-label="Ordenar experiências">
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
						{place.posts.map((p) => (
							<button
								className="post"
								key={p.id}
								onClick={() => navigate("posts/" + p.id)}
							>
								<img src={p.cover} alt={p.alt} />
								{p.title ?? "Experiência"} · @{p.username}
							</button>
						))}
					</>
				)}
				{place.posts.length > 0 && place.archive.length > 0 && (
					<>
						<h3>Acervo</h3>
						<Slider images={place.archive} />
					</>
				)}
				{place.nextOffset !== null && (
					<button disabled={busy} onClick={more}>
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
			</div>
		</>
	);
}
