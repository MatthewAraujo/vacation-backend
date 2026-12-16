import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
const proxy = {
	"^/(conta/|termos/|privacidade/|@[a-zA-Z0-9_%]+(?:\\?|$))": {
		target: "http://127.0.0.1:" + (process.env.VACATION_API_PORT || 3261),
	},
	"/api": {
		target: "http://127.0.0.1:" + (process.env.VACATION_API_PORT || 3261),
		rewrite: (p: string) => p.slice(4),
	},
};
const allowedHosts = ["homelab", "homelab.tailb1c027.ts.net"]; // tailnet via aurora-port-sync
export default defineConfig({
	plugins: [react()],
	server: {
		host: "127.0.0.1",
		port: Number(process.env.VACATION_PORT || 5261),
		strictPort: true,
		allowedHosts,
		proxy,
	},
	preview: { host: "127.0.0.1", allowedHosts, proxy },
});
