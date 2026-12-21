import { describe, expect, it } from "vitest";
import {
	isSafeExternalUrl,
	safeDecodeURIComponent,
	safeUrlTransform,
} from "@/lib/sanitizeSchema";

describe("safeUrlTransform", () => {
	it("allows safe protocols, relative paths, fragments, and internal schemes", () => {
		expect(safeUrlTransform("https://obsidian.md")).toBe("https://obsidian.md");
		expect(safeUrlTransform("http://example.com/a")).toBe(
			"http://example.com/a",
		);
		expect(safeUrlTransform("mailto:user@example.com")).toBe(
			"mailto:user@example.com",
		);
		expect(safeUrlTransform("wiki:welcome#intro")).toBe("wiki:welcome#intro");
		expect(safeUrlTransform("wiki-missing:Foo")).toBe("wiki-missing:Foo");
		expect(safeUrlTransform("tag:notes/daily")).toBe("tag:notes/daily");
		expect(safeUrlTransform("#heading")).toBe("#heading");
		expect(safeUrlTransform("./files/photo.png")).toBe("./files/photo.png");
		expect(safeUrlTransform("assets/photo.png")).toBe("assets/photo.png");
		expect(safeUrlTransform("__PDF_EMBED__docs/Manual.pdf")).toBe(
			"__PDF_EMBED__docs/Manual.pdf",
		);
	});

	it("blocks dangerous schemes, control chars, and traversal in PDF embeds", () => {
		expect(safeUrlTransform("javascript:alert(1)")).toBe("");
		expect(safeUrlTransform("JAVASCRIPT:alert(1)")).toBe("");
		expect(safeUrlTransform("vbscript:msgbox(1)")).toBe("");
		expect(safeUrlTransform("data:text/html,<script>alert(1)</script>")).toBe(
			"",
		);
		expect(safeUrlTransform("java\tscript:alert(1)")).toBe("");
		expect(safeUrlTransform("__PDF_EMBED__../secret.pdf")).toBe("");
		expect(safeUrlTransform("__PDF_EMBED__.trash/deleted.pdf")).toBe("");
		expect(safeUrlTransform("//evil.example/a.js")).toBe("");
	});
});

describe("isSafeExternalUrl", () => {
	it("allows http and https URLs and rejects javascript/data/invalid URLs", () => {
		expect(isSafeExternalUrl("https://obsidian.md")).toBe(true);
		expect(isSafeExternalUrl("http://example.com")).toBe(true);
		expect(isSafeExternalUrl("javascript:alert(1)")).toBe(false);
		expect(isSafeExternalUrl("data:text/html,hi")).toBe(false);
		expect(isSafeExternalUrl("not a url")).toBe(false);
	});
});

describe("safeDecodeURIComponent", () => {
	it("decodes valid URI components and falls back safely on malformed input", () => {
		expect(safeDecodeURIComponent("hello%20world")).toBe("hello world");
		expect(safeDecodeURIComponent("%E0%A4%A")).toBe("%E0%A4%A");
	});
});
