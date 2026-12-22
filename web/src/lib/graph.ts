import type { Edge, Note } from "@/types";

export type ColorMode = "none" | "folder" | "tag";

// Curated, low-glare palette inspired by Obsidian's muted accent colors.
// Assigned deterministically to sorted group names when folder/tag coloring
// is opted into, avoiding chaotic random-hash hues.
const DARK_GROUP_PALETTE = [
	"#a78bfa", // violet
	"#60a5fa", // blue
	"#34d399", // emerald
	"#fbbf24", // amber
	"#f472b6", // rose
	"#38bdf8", // sky
	"#fb923c", // orange
	"#2dd4bf", // teal
];

const LIGHT_GROUP_PALETTE = [
	"#7c3aed", // violet
	"#2563eb", // blue
	"#059669", // emerald
	"#d97706", // amber
	"#db2777", // rose
	"#0284c7", // sky
	"#ea580c", // orange
	"#0d9488", // teal
];

// The grouping key used to color a node. None mode keeps the graph neutral
// (matching Obsidian's default monochrome graph). Folder mode uses the
// top-level folder; tag mode uses the note's first tag.
export function nodeGroup(note: Note, mode: ColorMode): string {
	if (mode === "none") return "";
	if (mode === "tag") return note.tags[0] ?? "";
	return note.folder ? note.folder.split("/")[0] : "";
}

// Assign cohesive palette colors deterministically across unique group names.
export function buildGroupColorMap(
	groups: Iterable<string>,
	isDark: boolean,
): Map<string, string> {
	const unique = [...new Set(groups)].filter(Boolean).sort();
	const palette = isDark ? DARK_GROUP_PALETTE : LIGHT_GROUP_PALETTE;
	const map = new Map<string, string>();
	for (let i = 0; i < unique.length; i++) {
		map.set(unique[i], palette[i % palette.length]);
	}
	return map;
}

export interface LabelBox {
	left: number;
	right: number;
	top: number;
	bottom: number;
}

export function boxesOverlap(a: LabelBox, b: LabelBox): boolean {
	return (
		a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
	);
}

// Smoothly fades non-focused node labels in as the user zooms closer, matching
// Obsidian's text-fade threshold behavior.
export function labelOpacityForScale(globalScale: number): number {
	const fadeStart = 0.55;
	const fadeEnd = 1.25;
	if (globalScale <= fadeStart) return 0;
	if (globalScale >= fadeEnd) return 0.86;
	return ((globalScale - fadeStart) / (fadeEnd - fadeStart)) * 0.86;
}

// Ids of notes with no connections at all (no outgoing links and no
// backlinks). Computed from the edge list so it matches what the graph draws.
export function orphanIdSet(notes: Note[], edges: Edge[]): Set<string> {
	const connected = new Set<string>();
	for (const e of edges) {
		connected.add(e.source);
		connected.add(e.target);
	}
	const orphans = new Set<string>();
	for (const n of notes) {
		if (!connected.has(n.id)) orphans.add(n.id);
	}
	return orphans;
}

// Min/max created timestamps (ms) across notes with a parseable created date,
// for the time-lapse slider. Returns null when no note has a usable date.
export function createdBounds(
	notes: Note[],
): { min: number; max: number } | null {
	let min = Infinity;
	let max = -Infinity;
	for (const n of notes) {
		const t = Date.parse(n.created);
		if (Number.isNaN(t)) continue;
		if (t < min) min = t;
		if (t > max) max = t;
	}
	if (min === Infinity) return null;
	return { min, max };
}

// Whether a note should be visible at a given time-lapse threshold (ms).
// Notes without a parseable created date are always shown so the time-lapse
// never hides content permanently.
export function visibleAtTime(note: Note, thresholdMs: number): boolean {
	const t = Date.parse(note.created);
	if (Number.isNaN(t)) return true;
	return t <= thresholdMs;
}
