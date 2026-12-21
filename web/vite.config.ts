import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// CSP shipped inside production HTML so exported static sites (Netlify, GitHub
// Pages, S3, etc.) enforce the same baseline policy as the built-in Go server.
// `frame-ancestors` is omitted because browsers ignore it inside <meta> tags
// (the Go server still sends it via the HTTP header).
const EXPORT_CSP =
	"default-src 'self'; script-src 'self' blob:; style-src 'self' 'unsafe-inline'; " +
	"img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; " +
	"worker-src 'self' blob:";

export default defineConfig(({ command }) => ({
	base: "./",
	plugins: [
		tailwindcss(),
		react(),
		{
			name: "inject-export-csp",
			transformIndexHtml(html) {
				if (command !== "build") return html;
				return [
					{
						tag: "meta",
						attrs: {
							"http-equiv": "Content-Security-Policy",
							content: EXPORT_CSP,
						},
						injectTo: "head-prepend",
					},
				];
			},
		},
	],
	resolve: {
		alias: {
			"@": path.resolve(__dirname, "./src"),
		},
	},
	build: {
		outDir: "../static",
		emptyOutDir: true,
		rollupOptions: {
			output: {
				// Collapse all of mermaid's internal chunks (dagre, sequence,
				// flowchart, etc.) into a single chunk. Mermaid normally splits
				// each diagram type into its own dynamically-imported sub-chunk;
				// any one of those failing to load (transient network, aborted
				// fetch from a remount) breaks that diagram type for the rest of
				// the session because the browser caches failed module promises.
				manualChunks(id) {
					if (id.includes("node_modules/mermaid")) return "mermaid";
				},
			},
		},
	},
	test: {
		environment: "jsdom",
		setupFiles: ["./src/test/setup.ts"],
		css: false,
	},
}));
