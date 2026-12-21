import { defaultSchema } from "rehype-sanitize";

// Allow callout sentinel attributes produced by the Go parser, plus elements
// needed by GFM (mark, task-list checkboxes), syntax highlighting (className),
// and block-reference anchors (span id / data-block-anchor emitted by
// preprocessContent for Obsidian ^block-id markers).
// `clobberPrefix: ""` disables the default `user-content-` prefix — remark-gfm
// already emits footnote ids with that prefix, and re-prefixing would break the
// matching `#user-content-fn-N` hrefs.
export const sanitizeSchema = {
	...defaultSchema,
	clobberPrefix: "",
	tagNames: [...(defaultSchema.tagNames ?? []), "mark"],
	protocols: {
		...defaultSchema.protocols,
		href: [
			...((defaultSchema.protocols?.href ?? []) as string[]),
			"wiki",
			"wiki-missing",
			"tag",
		],
	},
	attributes: {
		...defaultSchema.attributes,
		// Allow `id` on anchors so GFM footnote *references* keep their
		// `user-content-fnref-N` id — without it the back-reference arrow in a
		// footnote definition has no element to scroll back to. `clobberPrefix:
		// ""` keeps the id matching the `#user-content-fnref-N` href.
		a: [...((defaultSchema.attributes?.a ?? []) as string[]), "id"],
		// hast-util-sanitize matches camelCase *property* names, not HTML
		// attribute names: data-callout → dataCallout, class → className.
		span: [
			...((defaultSchema.attributes?.span ?? []) as string[]),
			"dataCallout",
			"dataCalloutTitle",
			"dataCalloutCollapsed",
			"dataBlockAnchor",
			"id",
			[
				"className",
				"cb-state",
				"cb-progress",
				"cb-cancelled",
				"cb-important",
				"cb-question",
				"cb-star",
				"cb-forward",
			],
		],
		mark: [],
		input: ["type", "checked", "disabled"],
	},
};

const SAFE_URL_PROTOCOLS = new Set([
	"http:",
	"https:",
	"mailto:",
	"tel:",
	"wiki:",
	"wiki-missing:",
	"tag:",
]);

// Allowlist-based URL transform for react-markdown (replaces the permissive
// `(url) => url` override so link/image safety does not rely solely on
// rehype-sanitize). Permits relative paths, fragments, Obsidian internal
// schemes, and PDF embed markers while rejecting javascript:, vbscript:, data:,
// and path-traversal PDF embed paths.
export function safeUrlTransform(url: string): string {
	const trimmed = url.trim();
	if (!trimmed) return "";

	// Control characters can confuse browser URL parsers.
	for (let i = 0; i < trimmed.length; i++) {
		const code = trimmed.charCodeAt(i);
		if (code <= 0x1f || code === 0x7f) return "";
	}

	if (trimmed.startsWith("__PDF_EMBED__")) {
		const rawPath = safeDecodeURIComponent(
			trimmed.slice("__PDF_EMBED__".length),
		);
		if (
			!rawPath ||
			rawPath.startsWith("/") ||
			rawPath.includes("\\") ||
			rawPath.split("/").some((seg) => seg === ".." || seg.startsWith("."))
		) {
			return "";
		}
		return trimmed;
	}

	if (trimmed.startsWith("//")) return "";

	if (
		trimmed.startsWith("#") ||
		trimmed.startsWith("./") ||
		trimmed.startsWith("../") ||
		trimmed.startsWith("/")
	) {
		return trimmed;
	}

	const colon = trimmed.indexOf(":");
	const firstDelim = trimmed.search(/[/?#]/);
	// No scheme prefix → relative path (e.g. "image.png" or "assets/foo.png")
	if (colon === -1 || (firstDelim !== -1 && firstDelim < colon)) {
		return trimmed;
	}

	const scheme = trimmed.slice(0, colon + 1).toLowerCase();
	return SAFE_URL_PROTOCOLS.has(scheme) ? trimmed : "";
}

// Reports whether url is a valid http: or https: URL suitable for an external
// anchor (used by Canvas link nodes so javascript: URLs cannot execute).
export function isSafeExternalUrl(url: string): boolean {
	try {
		const parsed = new URL(url.trim());
		return parsed.protocol === "http:" || parsed.protocol === "https:";
	} catch {
		return false;
	}
}

// Decodes a URI component without throwing URIError on malformed percent
// sequences authored in notes or URLs.
export function safeDecodeURIComponent(value: string): string {
	try {
		return decodeURIComponent(value);
	} catch {
		return value;
	}
}
