// Fonte única dos tiles do mapa base. Ver docs/adr/005-mapa-base.md.
// Trocar de provedor é mudar este arquivo: URL, zoom máximo e crédito.
export const basemap = {
	url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
	maxZoom: 18,
	credit: {
		label: "OpenStreetMap",
		href: "https://www.openstreetmap.org/copyright",
	},
} as const;
