import { describe, expect, it } from "vitest";
import {
	boxesOverlap,
	buildGroupColorMap,
	createdBounds,
	labelOpacityForScale,
	nodeGroup,
	orphanIdSet,
	visibleAtTime,
} from "@/lib/graph";
import { makeNote } from "@/test/fixture";

describe("nodeGroup", () => {
	it("none mode always returns empty string for neutral coloring", () => {
		expect(
			nodeGroup(makeNote({ folder: "Work/Notes", tags: ["a"] }), "none"),
		).toBe("");
	});
	it("folder mode uses the top-level folder", () => {
		expect(nodeGroup(makeNote({ folder: "Work/Notes" }), "folder")).toBe(
			"Work",
		);
		expect(nodeGroup(makeNote({ folder: "" }), "folder")).toBe("");
	});
	it("tag mode uses the first tag", () => {
		expect(nodeGroup(makeNote({ tags: ["a", "b"] }), "tag")).toBe("a");
		expect(nodeGroup(makeNote({ tags: [] }), "tag")).toBe("");
	});
});

describe("buildGroupColorMap", () => {
	it("assigns deterministic distinct palette colors to sorted unique groups", () => {
		const a = buildGroupColorMap(
			["Guides", "Architecture", "Guides", ""],
			true,
		);
		const b = buildGroupColorMap(["Architecture", "Guides"], true);
		expect(a.size).toBe(2);
		expect(a.get("Architecture")).toBe(b.get("Architecture"));
		expect(a.get("Guides")).toBe(b.get("Guides"));
		expect(a.get("Architecture")).not.toBe(a.get("Guides"));
	});
});

describe("boxesOverlap", () => {
	it("detects overlapping and non-overlapping label boxes", () => {
		const a = { left: 0, right: 100, top: 0, bottom: 20 };
		expect(boxesOverlap(a, { left: 50, right: 150, top: 10, bottom: 30 })).toBe(
			true,
		);
		expect(boxesOverlap(a, { left: 100, right: 200, top: 0, bottom: 20 })).toBe(
			false,
		);
		expect(boxesOverlap(a, { left: 0, right: 100, top: 21, bottom: 40 })).toBe(
			false,
		);
	});
});

describe("labelOpacityForScale", () => {
	it("fades labels smoothly from 0 at far zoom to visible when zoomed in", () => {
		expect(labelOpacityForScale(0.4)).toBe(0);
		expect(labelOpacityForScale(0.9)).toBeGreaterThan(0);
		expect(labelOpacityForScale(0.9)).toBeLessThan(0.86);
		expect(labelOpacityForScale(1.5)).toBeCloseTo(0.86);
	});
});

describe("orphanIdSet", () => {
	it("returns notes with no edges", () => {
		const notes = [
			makeNote({ id: "a" }),
			makeNote({ id: "b" }),
			makeNote({ id: "c" }),
		];
		const edges = [{ source: "a", target: "b" }];
		const orphans = orphanIdSet(notes, edges);
		expect(orphans.has("c")).toBe(true);
		expect(orphans.has("a")).toBe(false);
		expect(orphans.has("b")).toBe(false);
	});
});

describe("createdBounds", () => {
	it("returns min/max of parseable dates", () => {
		const b = createdBounds([
			makeNote({ created: "2024-01-01T00:00:00Z" }),
			makeNote({ created: "2024-06-01T00:00:00Z" }),
			makeNote({ created: "not-a-date" }),
		]);
		expect(b).not.toBeNull();
		expect(b?.min).toBe(Date.parse("2024-01-01T00:00:00Z"));
		expect(b?.max).toBe(Date.parse("2024-06-01T00:00:00Z"));
	});
	it("returns null when no dates parse", () => {
		expect(createdBounds([makeNote({ created: "" })])).toBeNull();
	});
});

describe("visibleAtTime", () => {
	const threshold = Date.parse("2024-03-01T00:00:00Z");
	it("shows notes created at or before the threshold", () => {
		expect(
			visibleAtTime(makeNote({ created: "2024-01-01T00:00:00Z" }), threshold),
		).toBe(true);
		expect(
			visibleAtTime(makeNote({ created: "2024-06-01T00:00:00Z" }), threshold),
		).toBe(false);
	});
	it("always shows notes without a parseable date", () => {
		expect(visibleAtTime(makeNote({ created: "" }), threshold)).toBe(true);
	});
});
