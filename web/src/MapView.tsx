import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import { Minus, Plus } from "lucide-react";
import { basemap } from "./basemap";
import type { Bounds, Card, Marker, Point } from "./model";

const labels: [string, number, number][] = [
	["América do Norte", 62, -96],
	["América do Sul", 1, -60],
	["África", 6, 17],
	["Europa", 54, 19],
	["Ásia", 52, 93],
	["Oceania", -25, 132],
	["Oceano Atlântico", 20, -39],
	["Oceano Índico", -19, 78],
	["Oceano Pacífico", -12, -135],
];
function worldZoom(m: L.Map) {
	const { x, y } = m.getSize();
	return Math.max(0.3, Math.log2(Math.min(x * 0.995, y * 1.78) / 256));
}
function reset(m: L.Map) {
	m.setView([17, 0], worldZoom(m), { animate: false });
}
export type Controls = { world: () => void; go: (p: Point, z: number) => void };
type Props = {
	onMove: (view: Bounds) => void;
	markers: Marker[];
	cards: Pick<Card, "placeId" | "name" | "latitude" | "longitude" | "cover">[];
	view: Bounds | null;
	controls: React.RefObject<Controls | null>;
	onSelect: (m: Marker) => void;
	highlight: string;
	about: () => void;
};
// Régua de profundidade do canvas: cada nível é uma faixa de zoom do mapa.
// [rótulo, zoom a partir do qual o nível vale, zoom ao escolher o nível]
const levels = [
	["Mundo", 0, 0],
	["País", 4, 5],
	["Cidade", 9, 11],
	["Lugar", 14, 15],
] as const;
function level(zoom: number) {
	let n = 0;
	levels.forEach(([, z], i) => {
		if (zoom >= z) n = i;
	});
	return n;
}
export function MapView({
	onMove,
	markers,
	cards,
	view,
	controls,
	onSelect,
	highlight,
	about,
}: Props) {
	const ref = useRef<HTMLDivElement>(null),
		map = useRef<L.Map | null>(null);
	const [tileError, setTileError] = useState(false);
	const latest = useRef(onSelect);
	latest.current = onSelect;
	useEffect(() => {
		const elem = ref.current!;
		const m = L.map(elem, {
			attributionControl: false,
			zoomControl: false,
			zoomSnap: 0,
			zoomDelta: 1,
			zoomAnimation: false,
			minZoom: 0.3,
			maxZoom: 18,
			worldCopyJump: true,
			maxBounds: [
				[-85, -360],
				[85, 360],
			],
			maxBoundsViscosity: 0.9,
			preferCanvas: true,
		});
		map.current = m;
		m.createPane("continents").style.zIndex = "150";
		const layers = L.layerGroup().addTo(m);
		const tiles = L.tileLayer(basemap.url, { maxZoom: basemap.maxZoom });
		tiles.on("tileerror", () => setTileError(true));
		tiles.on("tileload", () => setTileError(false));
		const texts = L.layerGroup();
		for (const [name, lat, lng] of labels) {
			const ocean = name.startsWith("Oceano");
			L.marker([lat, lng], {
				interactive: false,
				keyboard: false,
				icon: L.divIcon({
					className: ocean ? "ocean" : "continent",
					html: name,
					iconSize: [130, 30],
				}),
			}).addTo(texts);
		}
		const stop = new AbortController();
		fetch("/world.json", { signal: stop.signal })
			.then((r) => r.json())
			.then((data) => {
				if (stop.signal.aborted) return;
				for (const shift of [-360, 0, 360]) {
					L.geoJSON(data, {
						pane: "continents",
						interactive: false,
						coordsToLatLng: (xy) => L.latLng(xy[1], xy[0] + shift),
						style: {
							color: "#C9D7E0",
							weight: 1,
							fillColor: "#F6F3EA",
							fillOpacity: 1,
						},
					}).addTo(layers);
				}
			})
			.catch(() => {
				if (!stop.signal.aborted) setTileError(true);
			});
		function sync() {
			const b = m.getBounds(),
				zoom = m.getZoom();
			const wrap = (x: number) => ((((x + 180) % 360) + 360) % 360) - 180;
			const full = b.getEast() - b.getWest() >= 360;
			onMove({
				west: full ? -180 : wrap(b.getWest()),
				east: full ? 180 : wrap(b.getEast()),
				north: Math.min(90, b.getNorth()),
				south: Math.max(-90, b.getSouth()),
				zoom,
			});
			if (zoom >= 4) {
				if (!m.hasLayer(tiles)) tiles.addTo(m);
			} else {
				m.removeLayer(tiles);
				setTileError(false);
			}
			if (zoom < 3.5 && m.getSize().x > 600) texts.addTo(m);
			else m.removeLayer(texts);
		}
		m.on("moveend", sync);
		reset(m);
		controls.current = {
			world: () => reset(m),
			go: (p, z) => m.setView([p.latitude, p.longitude], z, { animate: false }),
		};
		let initialWidth = m.getSize().x;
		const observer = new ResizeObserver(() => {
			const world = m.getZoom() === worldZoom(m);
			m.invalidateSize({ animate: false });
			if (world && initialWidth !== m.getSize().x) reset(m);
			initialWidth = m.getSize().x;
		});
		observer.observe(elem);
		return () => {
			observer.disconnect();
			stop.abort();
			m.remove();
			map.current = null;
		};
	}, [controls, onMove]);
	useEffect(() => {
		const m = map.current;
		if (!m || !view) return;
		const group = L.layerGroup().addTo(m);
		const size = 90 / 2 ** view.zoom;
		const cell = (p: Point) =>
			Math.floor(((p.longitude - view.west + 360) % 360) / size) +
			":" +
			Math.floor((p.latitude - view.south) / size);
		const taken: L.Point[] = [];
		const width = m.getSize().x,
			height = m.getSize().y;
		const mobile = width < 550;
		const space = mobile ? 43 : 54;
		for (const pin of markers) {
			const card = cards.find((c) =>
				pin.cell ? cell(c) === pin.cell : pin.placeId === c.placeId,
			);
			const isGroup = pin.kind === "cluster";
			const label = isGroup
				? [
						pin.publicPostCount && pin.publicPostCount + " publicações",
						pin.archivePlaceCount && pin.archivePlaceCount + " de acervo",
					]
						.filter(Boolean)
						.join(", ")
				: (card?.name ?? "Ver lugar");
			const node = document.createElement("span");
			const count = isGroup
				? (pin.publicPostCount ?? 0) + (pin.archivePlaceCount ?? 0)
				: (pin.publicPostCount ?? 1);
			// Mundo e país: discos numerados. Cidade e lugar: miniatura da foto.
			const photo = view.zoom >= 5 && !isGroup && card;
			node.className = photo ? "pin photo-pin" : "pin disc";
			if (photo) {
				const img = document.createElement("img");
				img.src = card.cover;
				img.alt = "";
				node.append(img);
				if (pin.publicPostCount && pin.publicPostCount > 1) {
					const b = document.createElement("b");
					b.dataset.n = String(pin.publicPostCount);
					node.append(b);
				}
			} else {
				const d = Math.round(26 + 5 * Math.log2(Math.max(1, count)));
				node.style.setProperty("--d", d + "px");
				// Número desenhado pelo CSS: o nome acessível já descreve o ponto.
				node.dataset.n = String(count);
			}
			const lng =
				pin.longitude +
				360 * Math.round((m.getCenter().lng - pin.longitude) / 360);
			const pos = m.latLngToLayerPoint([pin.latitude, lng]);
			const anchor = pos.clone();
			const origin = m.containerPointToLayerPoint([0, 0]);
			for (let n = 0; n < 60; n++) {
				const r = n === 0 ? 0 : space * (1 + Math.floor((n - 1) / 12)),
					a = (n * Math.PI) / 6;
				anchor.x = Math.max(
					origin.x + 27,
					Math.min(origin.x + width - 27, pos.x + Math.round(Math.cos(a) * r)),
				);
				anchor.y = Math.max(
					origin.y + 28,
					Math.min(origin.y + height - 28, pos.y + Math.round(Math.sin(a) * r)),
				);
				if (!taken.some((t) => t.distanceTo(anchor) < space)) break;
			}
			taken.push(anchor);
			if (anchor.distanceTo(pos) > 0)
				L.polyline([[pin.latitude, lng], m.layerPointToLatLng(anchor)], {
					weight: 1.5,
					color: "#10233A",
					interactive: false,
				}).addTo(group);
			const icon = L.divIcon({
				html: node,
				className: "pin-holder",
				iconSize: [48, 48],
			});
			const marker = L.marker(m.layerPointToLatLng(anchor), {
				icon,
				title: label,
				alt: label,
				riseOnHover: true,
			}).addTo(group);
			marker.on("click", () => latest.current(pin));
			const el = marker.getElement()!;
			el.setAttribute("aria-label", label);
			el.dataset.place = pin.placeId ?? "";
			el.dataset.cell = pin.cell ?? "";
			if (pin.cell)
				el.dataset.members = cards
					.filter((c) => cell(c) === pin.cell)
					.map((c) => c.placeId)
					.join(",");
		}
		return () => {
			group.remove();
		};
	}, [markers, cards, view]);
	useEffect(() => {
		ref.current
			?.querySelectorAll<HTMLElement>(".pin-holder")
			.forEach((el) =>
				el.classList.toggle(
					"active",
					!!highlight &&
						(el.dataset.place === highlight ||
							el.dataset.members?.split(",").includes(highlight) === true),
				),
			);
	}, [highlight, markers]);
	return (
		<section aria-label="Mapa interativo" className="map-area">
			<div
				ref={ref}
				className="map"
				role="region"
				aria-label="Mapa-múndi. Use as setas e as teclas mais e menos."
			/>
			<nav aria-label="Profundidade do mapa" className="ruler">
				<button aria-label="Afastar" onClick={() => map.current?.zoomOut()}>
					<Minus />
				</button>
				<ol>
					{levels.map(([label, , z], i) => (
						<li key={label}>
							<button
								aria-current={level(view?.zoom ?? 0) === i ? "true" : undefined}
								onClick={() => {
									const m = map.current;
									if (!m) return;
									if (i === 0) controls.current?.world();
									else m.setZoom(z, { animate: false });
								}}
							>
								<span aria-hidden="true" className="dot" />
								{label}
							</button>
						</li>
					))}
				</ol>
				<button aria-label="Aproximar" onClick={() => map.current?.zoomIn()}>
					<Plus />
				</button>
			</nav>
			{tileError && (
				<small className="tile-error">Mapa detalhado indisponível</small>
			)}
			<div className="source">
				<button onClick={about} aria-label="Sobre o Vacation">
					Sobre
				</button>{" "}
				·{" "}
				<a
					href="https://www.naturalearthdata.com/"
					target="_blank"
					rel="noreferrer"
				>
					Natural Earth
				</a>
				{(view?.zoom ?? 0) >= 4 && (
					<>
						{" "}
						·{" "}
						<a href={basemap.credit.href} target="_blank" rel="noreferrer">
							© {basemap.credit.label}
						</a>
					</>
				)}
			</div>
		</section>
	);
}
