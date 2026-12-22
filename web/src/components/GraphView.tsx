import {
	ChevronDown,
	Maximize2,
	Minus,
	Plus,
	Search,
	SlidersHorizontal,
	X,
} from "lucide-react";
import {
	useCallback,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import ForceGraph2D, { type ForceGraphMethods } from "react-force-graph-2d";
import { ScrollArea } from "@/components/ui/scroll-area";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useMobile } from "@/hooks/useMobile";
import {
	boxesOverlap,
	buildGroupColorMap,
	type ColorMode,
	createdBounds,
	type LabelBox,
	labelOpacityForScale,
	nodeGroup,
	orphanIdSet,
	visibleAtTime,
} from "@/lib/graph";
import { cn } from "@/lib/utils";
import type { Note, VaultData } from "@/types";

interface GraphNode {
	id: string;
	title: string;
	tags: string[];
	folder: string;
	degree: number;
	val: number;
	// Preserved positions across remounts
	x?: number;
	y?: number;
	vx?: number;
	vy?: number;
}

interface GraphLink {
	source: string | GraphNode;
	target: string | GraphNode;
}

interface GraphViewProps {
	vault: VaultData;
	selectedNote: Note | null;
	onSelectNote: (note: Note) => void;
	isDark?: boolean;
}

const MAX_LABEL_CHARS = 28;

function truncateLabel(title: string, full: boolean): string {
	if (full || title.length <= MAX_LABEL_CHARS) return title;
	return `${title.slice(0, MAX_LABEL_CHARS - 1).trimEnd()}…`;
}

function nodeRadius(
	degree: number,
	isSelected: boolean,
	isHovered: boolean,
): number {
	const base = 3 + Math.min(Math.sqrt(degree) * 1.15, 4.4);
	if (isHovered) return base + 1;
	if (isSelected) return base + 0.6;
	return base;
}

function linkEndpointId(endpoint: string | GraphNode): string {
	return typeof endpoint === "string" ? endpoint : endpoint.id;
}

// Stable position cache so the simulation doesn't restart from scratch on remount
const positionCache = new Map<string, { x: number; y: number }>();

export function GraphView({
	vault,
	selectedNote,
	onSelectNote,
	isDark = false,
}: GraphViewProps) {
	const isMobile = useMobile();
	const fgRef = useRef<ForceGraphMethods | undefined>(undefined);
	const containerRef = useRef<HTMLDivElement>(null);
	const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	const hasFittedRef = useRef(false);
	const [dimensions, setDimensions] = useState({ width: 800, height: 600 });
	const [filtersOpen, setFiltersOpen] = useState(() => !isMobile);
	const [tagSearch, setTagSearch] = useState("");
	const [activeTag, setActiveTag] = useState<string | null>(null);
	const [tagsOpen, setTagsOpen] = useState(() => !isMobile);
	const [colorMode, setColorMode] = useState<ColorMode>("none");
	const [orphansOnly, setOrphansOnly] = useState(false);
	const [timeEnabled, setTimeEnabled] = useState(false);
	const [timeFrac, setTimeFrac] = useState(1);
	const [hoveredId, setHoveredId] = useState<string | null>(null);
	const searchRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		setFiltersOpen(!isMobile);
	}, [isMobile]);

	useLayoutEffect(() => {
		const el = containerRef.current;
		if (!el) return;
		const updateSize = (width: number, height: number) => {
			if (width > 0 && height > 0) {
				setDimensions((prev) => {
					if (prev.width === width && prev.height === height) return prev;
					hasFittedRef.current = false;
					return { width, height };
				});
			}
		};
		updateSize(el.clientWidth, el.clientHeight);
		const ro = new ResizeObserver((entries) => {
			clearTimeout(timerRef.current);
			timerRef.current = setTimeout(() => {
				const { width, height } = entries[0].contentRect;
				updateSize(width, height);
			}, 60);
		});
		ro.observe(el);
		return () => {
			ro.disconnect();
			clearTimeout(timerRef.current);
		};
	}, []);

	// Curated color groups when the user opts into folder or tag coloring.
	const colorGroups = useMemo(() => {
		if (colorMode === "none") return new Map<string, string>();
		return buildGroupColorMap(
			vault.notes.map((n) => nodeGroup(n, colorMode)),
			isDark,
		);
	}, [vault.notes, colorMode, isDark]);

	const groupOfNode = useCallback(
		(n: GraphNode) => {
			if (colorMode === "none") return "";
			if (colorMode === "tag") return n.tags[0] ?? "";
			return n.folder ? n.folder.split("/")[0] : "";
		},
		[colorMode],
	);

	const orphans = useMemo(
		() => orphanIdSet(vault.notes, vault.edges),
		[vault.notes, vault.edges],
	);

	const bounds = useMemo(() => createdBounds(vault.notes), [vault.notes]);
	const timeThreshold =
		bounds && timeEnabled
			? bounds.min + (bounds.max - bounds.min) * timeFrac
			: Number.POSITIVE_INFINITY;

	// All tags in the vault, filtered by the tag search input
	const allTags = useMemo(() => {
		const set = new Set<string>();
		for (const n of vault.notes) for (const t of n.tags) set.add(t);
		return [...set].sort();
	}, [vault.notes]);

	const lq = tagSearch.toLowerCase();
	const filteredTags = useMemo(
		() => (lq ? allTags.filter((t) => t.toLowerCase().includes(lq)) : allTags),
		[allTags, lq],
	);

	// Clear active tag if it's been filtered out of the list
	useEffect(() => {
		if (activeTag && !allTags.includes(activeTag)) setActiveTag(null);
	}, [allTags, activeTag]);

	// Build graph data - restore cached positions for stable simulation
	const graphData = useMemo(() => {
		const visibleIds = new Set(
			vault.notes
				.filter((n) => !activeTag || n.tags.includes(activeTag))
				.filter((n) => !orphansOnly || orphans.has(n.id))
				.filter((n) => visibleAtTime(n, timeThreshold))
				.map((n) => n.id),
		);

		const degreeMap = new Map<string, number>();
		const links: GraphLink[] = [];
		for (const e of vault.edges) {
			if (!visibleIds.has(e.source) || !visibleIds.has(e.target)) continue;
			links.push({ source: e.source, target: e.target });
			degreeMap.set(e.source, (degreeMap.get(e.source) ?? 0) + 1);
			degreeMap.set(e.target, (degreeMap.get(e.target) ?? 0) + 1);
		}

		const nodes: GraphNode[] = vault.notes
			.filter((n) => visibleIds.has(n.id))
			.map((n) => {
				const cached = positionCache.get(n.id);
				const degree = degreeMap.get(n.id) ?? 0;
				return {
					id: n.id,
					title: n.title,
					tags: n.tags,
					folder: n.folder,
					degree,
					val: 1 + Math.sqrt(degree),
					...(cached ?? {}),
				};
			});

		return { nodes, links };
	}, [
		vault.notes,
		vault.edges,
		activeTag,
		orphansOnly,
		orphans,
		timeThreshold,
	]);

	// Direct neighbor lookup for Obsidian-style hover focus & dimming.
	const neighborsById = useMemo(() => {
		const map = new Map<string, Set<string>>();
		for (const l of graphData.links) {
			const s = linkEndpointId(l.source);
			const t = linkEndpointId(l.target);
			let sSet = map.get(s);
			if (!sSet) {
				sSet = new Set();
				map.set(s, sSet);
			}
			sSet.add(t);
			let tSet = map.get(t);
			if (!tSet) {
				tSet = new Set();
				map.set(t, tSet);
			}
			tSet.add(s);
		}
		return map;
	}, [graphData.links]);

	// Tune d3-force parameters for airy, Obsidian-like spacing so nodes and
	// labels breathe naturally and orphans gently orbit near the center.
	useEffect(() => {
		const fg = fgRef.current;
		if (!fg || graphData.nodes.length === 0) return;

		const charge = fg.d3Force("charge");
		if (charge && typeof charge.strength === "function") {
			charge.strength(-180);
		}

		const link = fg.d3Force("link");
		if (link && typeof link.distance === "function") {
			link.distance(84);
		}

		// Soft gravity toward origin keeps disconnected/orphan notes inside the
		// viewport without cramping connected clusters.
		let simNodes: { x?: number; y?: number; vx?: number; vy?: number }[] = [];
		const centerPull = (alpha: number) => {
			const k = 0.045 * alpha;
			for (const n of simNodes) {
				if (n.x != null) n.vx = (n.vx ?? 0) - n.x * k;
				if (n.y != null) n.vy = (n.vy ?? 0) - n.y * k;
			}
		};
		centerPull.initialize = (
			nodes: { x?: number; y?: number; vx?: number; vy?: number }[],
		) => {
			simNodes = nodes;
		};
		fg.d3Force("radialCenter", centerPull);

		hasFittedRef.current = false;
		fg.d3ReheatSimulation();
	}, [graphData]);

	const fitGraph = useCallback(
		(duration = 320) => {
			const fg = fgRef.current;
			if (!fg || graphData.nodes.length === 0) return;
			// Reserve extra padding so wide labels on outer nodes don't clip at
			// viewport edges, and on desktop nudge the graph right of the floating
			// 220px filter panel so leftmost nodes stay unobstructed.
			const padding = isMobile ? 84 : 120;
			fg.zoomToFit(duration, padding);
			if (!isMobile && filtersOpen) {
				setTimeout(
					() => {
						const current = fgRef.current;
						if (!current) return;
						const zoom = current.zoom() || 1;
						const { x, y } = current.centerAt();
						current.centerAt(x - 105 / zoom, y, Math.min(duration, 200));
					},
					Math.max(duration, 40),
				);
			}
		},
		[isMobile, filtersOpen, graphData.nodes.length],
	);

	const zoomBy = useCallback((factor: number) => {
		const fg = fgRef.current;
		if (!fg) return;
		const current = fg.zoom();
		const next = Math.min(Math.max(current * factor, 0.2), 8);
		fg.zoom(next, 180);
	}, []);

	// Save node positions to cache on each tick so remounts restore positions
	const onEngineTick = useCallback(() => {
		for (const node of graphData.nodes) {
			if (node.x != null && node.y != null) {
				positionCache.set(node.id, { x: node.x, y: node.y });
			}
		}
	}, [graphData.nodes]);

	const onEngineStop = useCallback(() => {
		if (!hasFittedRef.current && graphData.nodes.length > 0) {
			hasFittedRef.current = true;
			fitGraph(260);
		}
	}, [fitGraph, graphData.nodes.length]);

	useEffect(() => {
		if (
			hasFittedRef.current ||
			graphData.nodes.length === 0 ||
			dimensions.width === 0
		) {
			return;
		}
		const t = setTimeout(() => {
			if (!hasFittedRef.current) {
				hasFittedRef.current = true;
				fitGraph(220);
			}
		}, 120);
		return () => clearTimeout(t);
	}, [dimensions.width, fitGraph, graphData.nodes.length]);

	const handleNodeClick = useCallback(
		(node: GraphNode) => {
			const note = vault.notes.find((n) => n.id === node.id);
			if (note) onSelectNote(note);
		},
		[vault, onSelectNote],
	);

	const handleNodeHover = useCallback((node: object | null) => {
		setHoveredId(node ? (node as GraphNode).id : null);
	}, []);

	const isNeighborOfHover = useCallback(
		(id: string) => {
			if (!hoveredId) return false;
			if (id === hoveredId) return true;
			return neighborsById.get(hoveredId)?.has(id) ?? false;
		},
		[hoveredId, neighborsById],
	);

	const linkColor = useCallback(
		(link: object) => {
			const l = link as GraphLink;
			const s = linkEndpointId(l.source);
			const t = linkEndpointId(l.target);
			if (hoveredId) {
				if (s === hoveredId || t === hoveredId) {
					return isDark
						? "rgba(167, 139, 250, 0.72)"
						: "rgba(124, 58, 237, 0.62)";
				}
				return isDark ? "rgba(255, 255, 255, 0.035)" : "rgba(9, 9, 11, 0.035)";
			}
			return isDark ? "rgba(255, 255, 255, 0.14)" : "rgba(9, 9, 11, 0.13)";
		},
		[hoveredId, isDark],
	);

	const linkWidth = useCallback(
		(link: object) => {
			if (!hoveredId) return 0.9;
			const l = link as GraphLink;
			const s = linkEndpointId(l.source);
			const t = linkEndpointId(l.target);
			return s === hoveredId || t === hoveredId ? 1.5 : 0.7;
		},
		[hoveredId],
	);

	// Draw nodes only here; labels are drawn in a dedicated top pass in
	// onRenderFramePost so edges never cut through text and overlapping labels
	// are culled cleanly in screen space.
	const drawNode = useCallback(
		(node: object, ctx: CanvasRenderingContext2D, globalScale: number) => {
			const n = node as GraphNode & { x?: number; y?: number };
			if (n.x == null || n.y == null) return;

			const isSelected = selectedNote?.id === n.id;
			const isHovered = hoveredId === n.id;
			const isNeighbor = hoveredId !== null && isNeighborOfHover(n.id);
			const isDimmed = hoveredId !== null && !isNeighbor;

			const r = nodeRadius(n.degree, isSelected, isHovered);
			const accent = isDark ? "#a78bfa" : "#7c3aed";
			const neutral = isDark ? "#a1a1aa" : "#71717a";
			const neighborNeutral = isDark ? "#f4f4f5" : "#18181b";

			let fill = colorGroups.get(groupOfNode(n)) ?? neutral;
			if (isHovered || isSelected) {
				fill = accent;
			} else if (isNeighbor && colorMode === "none") {
				fill = neighborNeutral;
			}

			ctx.save();
			if (isDimmed) ctx.globalAlpha = 0.16;

			// Soft focus ring on hovered or active note, matching Obsidian's highlight.
			if (isHovered || isSelected) {
				ctx.beginPath();
				ctx.arc(n.x, n.y, r + 2.6 / Math.max(globalScale, 0.8), 0, 2 * Math.PI);
				ctx.fillStyle = isDark
					? "rgba(167, 139, 250, 0.22)"
					: "rgba(124, 58, 237, 0.16)";
				ctx.fill();
			}

			ctx.beginPath();
			ctx.arc(n.x, n.y, r, 0, 2 * Math.PI);
			ctx.fillStyle = fill;
			ctx.fill();

			ctx.restore();
		},
		[
			selectedNote?.id,
			hoveredId,
			isNeighborOfHover,
			isDark,
			colorGroups,
			groupOfNode,
			colorMode,
		],
	);

	const paintPointerArea = useCallback(
		(
			node: object,
			paintColor: string,
			ctx: CanvasRenderingContext2D,
			globalScale: number,
		) => {
			const n = node as GraphNode & { x?: number; y?: number };
			if (n.x == null || n.y == null) return;
			const r =
				nodeRadius(n.degree, selectedNote?.id === n.id, hoveredId === n.id) +
				Math.max(4, 6 / globalScale);
			ctx.beginPath();
			ctx.arc(n.x, n.y, r, 0, 2 * Math.PI);
			ctx.fillStyle = paintColor;
			ctx.fill();
		},
		[selectedNote?.id, hoveredId],
	);

	// Top-layer label pass with screen-space collision avoidance and smooth
	// zoom-dependent fade.
	const drawLabels = useCallback(
		(ctx: CanvasRenderingContext2D, globalScale: number) => {
			const baseAlpha = labelOpacityForScale(globalScale);
			const fontSize = 11.5 / globalScale;
			const padX = 7 / globalScale;
			const padY = 4 / globalScale;
			const offsetY = 4.5 / globalScale;
			const haloWidth = 3 / globalScale;
			const bgHalo = isDark
				? "rgba(9, 9, 11, 0.82)"
				: "rgba(255, 255, 255, 0.88)";

			// Priority order: hovered -> hover neighbors -> selected -> highest degree.
			const prioritized = [...graphData.nodes].sort((a, b) => {
				const score = (n: GraphNode) => {
					if (n.id === hoveredId) return 4;
					if (hoveredId && isNeighborOfHover(n.id)) return 3;
					if (n.id === selectedNote?.id) return 2;
					return 1;
				};
				const diff = score(b) - score(a);
				if (diff !== 0) return diff;
				return b.degree - a.degree;
			});

			const nodeMargin = 3 / globalScale;
			const nodeBoxes: { id: string; box: LabelBox }[] = [];
			for (const n of graphData.nodes) {
				if (n.x == null || n.y == null) continue;
				const r =
					nodeRadius(n.degree, n.id === selectedNote?.id, n.id === hoveredId) +
					nodeMargin;
				nodeBoxes.push({
					id: n.id,
					box: {
						left: n.x - r,
						right: n.x + r,
						top: n.y - r,
						bottom: n.y + r,
					},
				});
			}

			const placed: LabelBox[] = [];

			ctx.save();
			ctx.textAlign = "center";
			ctx.textBaseline = "top";

			for (const n of prioritized) {
				if (n.x == null || n.y == null) continue;

				const isHovered = n.id === hoveredId;
				const isNeighbor = hoveredId !== null && isNeighborOfHover(n.id);
				const isSelected = n.id === selectedNote?.id;
				const isFocused = isHovered || isNeighbor || isSelected;

				let alpha = baseAlpha;
				if (hoveredId) {
					alpha = isHovered ? 1 : isNeighbor ? 0.92 : baseAlpha * 0.14;
				} else if (isSelected) {
					alpha = 0.95;
				}
				if (alpha <= 0.04) continue;

				const text = truncateLabel(n.title, isHovered || isSelected);
				const weight = isHovered || isSelected ? "600" : "400";
				ctx.font = `${weight} ${fontSize}px "Geist", -apple-system, BlinkMacSystemFont, sans-serif`;

				const r = nodeRadius(n.degree, isSelected, isHovered);
				const labelY = n.y + r + offsetY;
				const width = ctx.measureText(text).width;
				const box: LabelBox = {
					left: n.x - width / 2 - padX,
					right: n.x + width / 2 + padX,
					top: labelY - padY / 2,
					bottom: labelY + fontSize + padY,
				};

				// Never let labels collide with other labels or neighboring node dots
				// (except the hovered node always renders).
				if (!isHovered) {
					const hitsLabel = placed.some((b) => boxesOverlap(b, box));
					const hitsOtherNode = nodeBoxes.some(
						(nb) => nb.id !== n.id && boxesOverlap(nb.box, box),
					);
					if (hitsLabel || hitsOtherNode) continue;
				}
				placed.push(box);

				ctx.globalAlpha = alpha;
				ctx.lineWidth = haloWidth;
				ctx.lineJoin = "round";
				ctx.strokeStyle = bgHalo;
				ctx.strokeText(text, n.x, labelY);

				ctx.fillStyle = isFocused
					? isDark
						? "#fafafa"
						: "#09090b"
					: isDark
						? "#d4d4d8"
						: "#3f3f46";
				ctx.fillText(text, n.x, labelY);
			}

			ctx.restore();
		},
		[graphData.nodes, hoveredId, isNeighborOfHover, selectedNote?.id, isDark],
	);

	// Legend entries for the active color mode, capped so a tag-heavy vault
	// doesn't overflow the panel.
	const legendEntries = useMemo(
		() => [...colorGroups.entries()].slice(0, 10),
		[colorGroups],
	);
	const legendOverflow = colorGroups.size - legendEntries.length;

	const thresholdLabel =
		bounds && timeEnabled
			? new Date(timeThreshold).toLocaleDateString(undefined, {
					year: "numeric",
					month: "short",
				})
			: null;

	return (
		<TooltipProvider>
			<div ref={containerRef} className="w-full h-full relative bg-background">
				<ForceGraph2D
					ref={fgRef}
					graphData={graphData}
					width={dimensions.width}
					height={dimensions.height}
					nodeLabel={() => ""}
					linkColor={linkColor}
					linkWidth={linkWidth}
					onNodeClick={handleNodeClick as (node: object) => void}
					onNodeHover={handleNodeHover}
					backgroundColor="transparent"
					warmupTicks={80}
					d3VelocityDecay={0.35}
					onEngineTick={onEngineTick}
					onEngineStop={onEngineStop}
					nodeCanvasObject={drawNode}
					nodePointerAreaPaint={paintPointerArea}
					onRenderFramePost={drawLabels}
				/>

				{/* Filter panel (collapsible pill on mobile so graph stays unobstructed) */}
				{isMobile && !filtersOpen ? (
					<button
						type="button"
						onClick={() => setFiltersOpen(true)}
						aria-label="Open graph filters"
						className="absolute top-3 left-3 flex h-9 items-center gap-1.5 rounded-md border border-border bg-background/90 px-3 text-xs font-medium text-foreground shadow-sm backdrop-blur-sm transition-colors hover:bg-accent"
					>
						<SlidersHorizontal className="h-3.5 w-3.5" />
						<span>Filters</span>
						{(activeTag ||
							orphansOnly ||
							timeEnabled ||
							colorMode !== "none") && (
							<span className="h-1.5 w-1.5 rounded-full bg-foreground" />
						)}
					</button>
				) : (
					<div className="absolute top-3 left-3 flex flex-col gap-2 w-[min(240px,calc(100vw-24px))] max-h-[calc(100%-5rem)] overflow-y-auto sm:w-[220px] sm:max-h-none sm:overflow-visible">
						{isMobile && (
							<div className="flex items-center justify-between rounded-md border border-border bg-background/95 px-2.5 py-1.5 shadow-sm backdrop-blur-sm">
								<span className="flex items-center gap-1.5 text-xs font-medium text-foreground">
									<SlidersHorizontal className="h-3.5 w-3.5" />
									Filters
								</span>
								<button
									type="button"
									onClick={() => setFiltersOpen(false)}
									aria-label="Close graph filters"
									className="flex h-7 w-7 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
								>
									<X className="h-4 w-4" />
								</button>
							</div>
						)}

						{/* Controls: color mode, orphans, time-lapse */}
						<div className="rounded-md border border-border bg-background/90 backdrop-blur-sm px-2.5 py-2 shadow-sm space-y-2">
							<div className="flex items-center justify-between gap-2">
								<span className="text-[10px] font-medium text-muted-foreground">
									Color
								</span>
								<div className="flex items-center rounded border border-border p-0.5">
									{(["none", "folder", "tag"] as const).map((m) => (
										<button
											type="button"
											key={m}
											onClick={() => setColorMode(m)}
											className={cn(
												"rounded px-1.5 py-0.5 text-[10px] capitalize transition-colors",
												colorMode === m
													? "bg-foreground text-background"
													: "text-muted-foreground hover:text-foreground",
											)}
										>
											{m}
										</button>
									))}
								</div>
							</div>
							<button
								type="button"
								onClick={() => setOrphansOnly((o) => !o)}
								className={cn(
									"flex w-full items-center justify-between rounded px-1.5 py-1 text-[10px] transition-colors",
									orphansOnly
										? "bg-foreground text-background"
										: "text-muted-foreground hover:text-foreground hover:bg-accent/60",
								)}
							>
								<span>Orphans only</span>
								<span className="opacity-70">{orphans.size}</span>
							</button>
							{bounds && (
								<div className="space-y-1">
									<button
										type="button"
										onClick={() => setTimeEnabled((t) => !t)}
										className={cn(
											"flex w-full items-center justify-between rounded px-1.5 py-1 text-[10px] transition-colors",
											timeEnabled
												? "bg-foreground text-background"
												: "text-muted-foreground hover:text-foreground hover:bg-accent/60",
										)}
									>
										<span>Time-lapse</span>
										{thresholdLabel && (
											<span className="opacity-70">{thresholdLabel}</span>
										)}
									</button>
									{timeEnabled && (
										<input
											type="range"
											min={0}
											max={1}
											step={0.01}
											value={timeFrac}
											onChange={(e) => setTimeFrac(Number(e.target.value))}
											className="w-full accent-foreground"
											aria-label="Time-lapse threshold"
										/>
									)}
								</div>
							)}
						</div>

						{/* Tag search input */}
						<div className="flex items-center gap-1.5 rounded-md border border-border bg-background/90 backdrop-blur-sm px-2.5 py-1.5 shadow-sm">
							<Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
							<input
								ref={searchRef}
								value={tagSearch}
								onChange={(e) => setTagSearch(e.target.value)}
								placeholder="Filter tags…"
								className="flex-1 min-w-0 bg-transparent text-base outline-none placeholder:text-muted-foreground text-foreground sm:text-xs"
							/>
							{tagSearch && (
								<button
									type="button"
									onClick={() => {
										setTagSearch("");
										searchRef.current?.focus();
									}}
									aria-label="Clear tag filter"
									className="text-muted-foreground hover:text-foreground"
								>
									<X className="h-3 w-3" />
								</button>
							)}
						</div>

						{/* Tag filter chips - collapsible, scrollable */}
						{allTags.length > 0 && (
							<div className="rounded-md border border-border bg-background/90 backdrop-blur-sm shadow-sm overflow-hidden">
								<button
									type="button"
									onClick={() => setTagsOpen((o) => !o)}
									className="flex w-full items-center justify-between px-2.5 py-1.5 text-[10px] font-medium text-muted-foreground hover:text-foreground transition-colors"
								>
									<span>
										Tags{" "}
										{activeTag && (
											<span className="text-foreground">- {activeTag}</span>
										)}
									</span>
									<ChevronDown
										className={cn(
											"h-3 w-3 transition-transform duration-150",
											tagsOpen && "rotate-180",
										)}
									/>
								</button>
								{tagsOpen && (
									<div className="h-40 sm:h-48">
										<ScrollArea className="h-full">
											<div className="px-2 pb-2">
												{filteredTags.length === 0 ? (
													<p className="text-[10px] text-muted-foreground italic px-0.5">
														No matches
													</p>
												) : (
													<div className="flex flex-wrap gap-1">
														{filteredTags.map((tag) => (
															<button
																type="button"
																key={tag}
																onClick={() =>
																	setActiveTag((t) => (t === tag ? null : tag))
																}
																className={cn(
																	"rounded-full border px-2 py-0.5 text-[10px] transition-colors",
																	activeTag === tag
																		? "border-foreground bg-foreground text-background"
																		: "border-border text-muted-foreground hover:text-foreground",
																)}
															>
																#{tag}
															</button>
														))}
													</div>
												)}
											</div>
										</ScrollArea>
									</div>
								)}
							</div>
						)}
					</div>
				)}

				{/* Zoom & fit controls */}
				<div className="absolute bottom-3 left-3 flex items-center gap-1 rounded-md border border-border bg-background/90 p-1 shadow-sm backdrop-blur-sm sm:bottom-4 sm:left-4">
					<button
						type="button"
						onClick={() => zoomBy(1.35)}
						aria-label="Zoom in"
						className="flex h-8 w-8 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
					>
						<Plus className="h-4 w-4" />
					</button>
					<button
						type="button"
						onClick={() => zoomBy(1 / 1.35)}
						aria-label="Zoom out"
						className="flex h-8 w-8 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
					>
						<Minus className="h-4 w-4" />
					</button>
					<button
						type="button"
						onClick={() => fitGraph()}
						aria-label="Fit graph to screen"
						className="flex h-8 w-8 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
					>
						<Maximize2 className="h-3.5 w-3.5" />
					</button>
				</div>

				{/* Legend */}
				<div className="pointer-events-none absolute bottom-3 right-3 rounded-md border border-border bg-background/90 px-2.5 py-1.5 text-[11px] text-muted-foreground backdrop-blur-sm max-w-[200px] sm:bottom-4 sm:right-4 sm:px-3 sm:py-2 sm:text-xs">
					<p className={cn(!isMobile && legendEntries.length > 0 && "mb-1.5")}>
						{graphData.nodes.length} / {vault.notes.length} notes -{" "}
						{graphData.links.length} links
					</p>
					{!isMobile && legendEntries.length > 0 && (
						<div className="space-y-1">
							{legendEntries.map(([group, color]) => (
								<div key={group} className="flex items-center gap-1.5">
									<span
										className="h-2 w-2 rounded-full shrink-0"
										style={{ backgroundColor: color }}
									/>
									<span className="truncate text-[10px]">
										{colorMode === "tag" ? `#${group}` : group}
									</span>
								</div>
							))}
							{legendOverflow > 0 && (
								<p className="text-[10px] text-muted-foreground/60">
									+{legendOverflow} more
								</p>
							)}
						</div>
					)}
					<p className="mt-1 text-[10px] text-muted-foreground/60 sm:mt-1.5 sm:text-xs">
						{isMobile
							? "Pinch - Drag - Tap to open"
							: "Scroll - Drag - Click to open"}
					</p>
				</div>
			</div>
		</TooltipProvider>
	);
}
