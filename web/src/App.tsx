import githubCss from "highlight.js/styles/github.css?inline";
import githubDarkCss from "highlight.js/styles/github-dark.css?inline";
import {
	ChevronLeft,
	ChevronRight,
	FileText,
	GitGraph,
	Moon,
	PanelLeft,
	PanelRight,
	Search,
	Sun,
} from "lucide-react";
import {
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { Layout } from "@/components/Layout";
import { PasswordPrompt } from "@/components/PasswordPrompt";
import { SearchDialog } from "@/components/SearchDialog";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@/components/ui/tooltip";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { NoteContentContext, useNoteContent } from "@/hooks/useNoteContent";
import { useVaultData } from "@/hooks/useVaultData";
import {
	getPageContext,
	noteIdFromLocation,
	notePageFilename,
	noteUrl,
} from "@/lib/routing";
import { cn } from "@/lib/utils";

type View = "notes" | "graph" | "canvas";

// Resolved once at startup: pre-rendered note pages stamp data attributes on
// #root before React mounts, switching the app from hash to path routing.
const page = getPageContext();
const routing = page.routing;

export default function App() {
	const {
		vault,
		loading,
		error,
		needsPassword,
		unlock,
		unlockError,
		unlocking,
	} = useVaultData();
	const { hydratedVault, ensure, ready } = useNoteContent(vault);
	const [view, setView] = useState<View>("notes");
	const [searchOpen, setSearchOpen] = useState(false);
	const [sidebarOpen, setSidebarOpen] = useLocalStorage(
		"sidebar-open",
		window.innerWidth >= 768,
	);
	const [rightSidebarOpen, setRightSidebarOpen] = useLocalStorage(
		"right-sidebar-open",
		window.innerWidth >= 1024,
	);
	const [dark, setDark] = useLocalStorage(
		"dark-mode",
		window.matchMedia("(prefers-color-scheme: dark)").matches,
	);
	const [activeNoteId, setActiveNoteId] = useLocalStorage<string | null>(
		"active-note-id",
		null,
	);
	const [activeTag, setActiveTag] = useLocalStorage<string | null>(
		"active-tag",
		null,
	);
	const [activeCanvasId, setActiveCanvasId] = useState<string | null>(null);
	const [sidebarTab, setSidebarTab] = useLocalStorage<"files" | "tags">(
		"sidebar-tab",
		"files",
	);

	// History stack: [{noteId, anchor}], cursor points to current entry
	const historyRef = useRef<{ noteId: string; anchor?: string }[]>([]);
	const cursorRef = useRef(-1);
	const navigatingRef = useRef(false); // true when back/fwd triggers a note change

	const canBack = cursorRef.current > 0;
	const canFwd = cursorRef.current < historyRef.current.length - 1;
	// Dummy state to force re-render when history changes
	const [, setHistoryVersion] = useState(0);
	const bumpHistory = useCallback(() => setHistoryVersion((v) => v + 1), []);

	const pushHistory = useCallback(
		(noteId: string, anchor?: string) => {
			if (navigatingRef.current) return;
			const stack = historyRef.current;
			const cursor = cursorRef.current;
			const cur = stack[cursor];
			// Avoid duplicate consecutive entries
			if (cur && cur.noteId === noteId && cur.anchor === anchor) return;
			// Truncate forward entries
			historyRef.current = [
				...stack.slice(0, cursor + 1),
				{ noteId, anchor },
			].slice(-50);
			cursorRef.current = historyRef.current.length - 1;
			bumpHistory();
		},
		[bumpHistory],
	);

	const goBack = useCallback(() => {
		if (cursorRef.current <= 0) return;
		cursorRef.current--;
		const entry = historyRef.current[cursorRef.current];
		navigatingRef.current = true;
		setActiveNoteId(entry.noteId);
		navigatingRef.current = false;
		bumpHistory();
	}, [setActiveNoteId, bumpHistory]);

	const goForward = useCallback(() => {
		if (cursorRef.current >= historyRef.current.length - 1) return;
		cursorRef.current++;
		const entry = historyRef.current[cursorRef.current];
		navigatingRef.current = true;
		setActiveNoteId(entry.noteId);
		navigatingRef.current = false;
		bumpHistory();
	}, [setActiveNoteId, bumpHistory]);

	const handleTagClick = useCallback(
		(tag: string) => {
			setActiveTag(tag);
			setSidebarTab("tags");
			setSidebarOpen(true);
		},
		[setActiveTag, setSidebarTab, setSidebarOpen],
	);

	const [showSlowSpinner, setShowSlowSpinner] = useState(false);
	const hasSyncedUrlRef = useRef(false);

	useEffect(() => {
		if (!loading) {
			setShowSlowSpinner(false);
			return;
		}
		const t = setTimeout(() => setShowSlowSpinner(true), 700);
		return () => clearTimeout(t);
	}, [loading]);

	useLayoutEffect(() => {
		document.documentElement.classList.toggle("dark", dark);
		document.documentElement.classList.toggle("light", !dark);
		let style = document.getElementById(
			"hljs-theme",
		) as HTMLStyleElement | null;
		if (!style) {
			style = document.createElement("style");
			style.id = "hljs-theme";
			document.head.appendChild(style);
		}
		style.textContent = dark ? githubDarkCss : githubCss;
	}, [dark]);

	// Sync active note from the URL on vault load (initial mount + live reload).
	// Must NOT depend on activeNoteId — otherwise it fights the URL-writer effect
	// below and creates an infinite A↔B loop on in-app back/forward navigation,
	// where the URL and activeNoteId are briefly out of sync.
	// biome-ignore lint/correctness/useExhaustiveDependencies: intentionally runs only on vault load; adding activeNoteId fights the URL-writer effect on back/forward navigation
	useEffect(() => {
		if (!vault || vault.notes.length === 0) return;
		hasSyncedUrlRef.current = true;
		const urlId = noteIdFromLocation(routing) ?? page.initialNoteId;
		const fromUrl = urlId ? vault.notes.find((n) => n.id === urlId) : null;
		if (fromUrl) {
			setActiveNoteId(fromUrl.id);
		} else if (
			!activeNoteId ||
			!vault.notes.find((n) => n.id === activeNoteId)
		) {
			setActiveNoteId(vault.notes[0].id);
		}
	}, [vault]);

	// Keep the URL in sync whenever activeNoteId changes. Gated on the vault
	// being loaded: before that, activeNoteId is whatever localStorage restored
	// and writing it would clobber the requested URL before the sync effect
	// above has had a chance to read it.
	useEffect(() => {
		if (!vault || !activeNoteId) return;
		if (routing === "path") {
			if (noteIdFromLocation("path") !== activeNoteId) {
				history.replaceState(null, "", `./${notePageFilename(activeNoteId)}`);
			}
		} else {
			const desired = `#${activeNoteId}`;
			if (location.hash !== desired) history.replaceState(null, "", desired);
		}
	}, [vault, activeNoteId]);

	// Keep the document title in sync with the active note
	useEffect(() => {
		if (!vault) return;
		const siteName = vault.name || "Obsidianator";
		const note = vault.notes.find((n) => n.id === activeNoteId);
		document.title = note ? `${note.title} - ${siteName}` : siteName;
	}, [vault, activeNoteId]);

	// In chunked mode, fetch the active note's content plus the content of
	// every note it links to — so transclusions and link hover-previews of the
	// active note resolve without each waiting on its own round trip.
	useEffect(() => {
		if (!vault || !activeNoteId) return;
		const note = vault.notes.find((n) => n.id === activeNoteId);
		if (!note) return;
		ensure([activeNoteId, ...note.links]);
	}, [vault, activeNoteId, ensure]);

	// Handle browser back/forward (URL change from browser chrome or external link)
	useEffect(() => {
		if (!vault) return;
		const onNav = () => {
			const id = noteIdFromLocation(routing);
			if (id && vault.notes.find((n) => n.id === id)) setActiveNoteId(id);
		};
		const event = routing === "path" ? "popstate" : "hashchange";
		window.addEventListener(event, onNav);
		return () => window.removeEventListener(event, onNav);
	}, [vault, setActiveNoteId]);

	useEffect(() => {
		const down = (e: KeyboardEvent) => {
			if ((e.metaKey || e.ctrlKey) && e.key === "k") {
				e.preventDefault();
				setSearchOpen(true);
			}
			if ((e.metaKey || e.ctrlKey) && e.key === "g") {
				e.preventDefault();
				setView((v) => (v === "graph" ? "notes" : "graph"));
			}
			if (e.altKey && e.key === "ArrowLeft") {
				e.preventDefault();
				goBack();
			}
			if (e.altKey && e.key === "ArrowRight") {
				e.preventDefault();
				goForward();
			}
		};
		window.addEventListener("keydown", down);
		return () => window.removeEventListener("keydown", down);
	}, [goBack, goForward]);

	if (loading) {
		return (
			<div
				className="app-boot-shimmer flex items-center justify-center"
				role="status"
				aria-label="Loading vault"
			>
				{showSlowSpinner && (
					<div className="relative z-10 flex flex-col items-center gap-3 animate-in fade-in duration-200">
						<div className="h-5 w-5 animate-spin rounded-full border-2 border-foreground/70 border-t-transparent" />
						<span className="text-xs text-muted-foreground">
							Loading vault…
						</span>
					</div>
				)}
			</div>
		);
	}

	if (needsPassword) {
		return (
			<PasswordPrompt onUnlock={unlock} error={unlockError} busy={unlocking} />
		);
	}

	if (error || !vault) {
		return (
			<div className="flex h-dvh items-center justify-center bg-background px-4">
				<div className="max-w-sm space-y-2 text-center">
					<p className="font-medium">Failed to load vault</p>
					<p className="text-sm text-muted-foreground">
						{error ?? "vault-data.json not found"}
					</p>
					<code className="block rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground mt-3">
						obsidianator export &lt;vault&gt; --serve
					</code>
				</div>
			</div>
		);
	}

	const v = hydratedVault ?? vault;
	// On the very first render after vault loads, prefer the URL-addressed note
	// over any stale localStorage value so the wrong note never flashes for a frame.
	const initialUrlId = noteIdFromLocation(routing) ?? page.initialNoteId;
	const resolvedActiveNoteId =
		!hasSyncedUrlRef.current &&
		initialUrlId &&
		v.notes.some((n) => n.id === initialUrlId)
			? initialUrlId
			: activeNoteId;

	return (
		<NoteContentContext.Provider value={{ ensure, ready }}>
			<TooltipProvider delayDuration={300}>
				<div className="flex h-dvh flex-col bg-background overflow-hidden animate-in fade-in duration-150">
					{/* ── Top bar ──────────────────────────────────────────────────── */}
					<header className="flex h-13 shrink-0 items-center gap-1 overflow-hidden border-b border-border px-2 sm:h-12 sm:gap-2 sm:px-3">
						{/* Sidebar toggle */}
						<Tooltip>
							<TooltipTrigger asChild>
								<button
									type="button"
									onClick={() => setSidebarOpen((v) => !v)}
									aria-label={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
									className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground sm:h-7 sm:w-7"
								>
									<PanelLeft className="h-4 w-4" />
								</button>
							</TooltipTrigger>
							<TooltipContent>
								{sidebarOpen ? "Hide sidebar" : "Show sidebar"}
							</TooltipContent>
						</Tooltip>

						{/* Back / Forward */}
						<Tooltip>
							<TooltipTrigger asChild>
								<button
									type="button"
									onClick={goBack}
									disabled={!canBack}
									aria-label="Go back"
									className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-30 disabled:pointer-events-none sm:flex"
								>
									<ChevronLeft className="h-4 w-4" />
								</button>
							</TooltipTrigger>
							<TooltipContent>
								Back <kbd className="ml-1 font-mono text-[10px]">Alt+←</kbd>
							</TooltipContent>
						</Tooltip>
						<Tooltip>
							<TooltipTrigger asChild>
								<button
									type="button"
									onClick={goForward}
									disabled={!canFwd}
									aria-label="Go forward"
									className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-30 disabled:pointer-events-none sm:flex"
								>
									<ChevronRight className="h-4 w-4" />
								</button>
							</TooltipTrigger>
							<TooltipContent>
								Forward <kbd className="ml-1 font-mono text-[10px]">Alt+→</kbd>
							</TooltipContent>
						</Tooltip>

						{/* Brand */}
						<div className="flex min-w-0 items-center gap-1.5 select-none">
							<img
								src="./logo.svg"
								alt=""
								className={cn("h-5 w-auto shrink-0", dark && "invert")}
							/>
							<span className="hidden text-sm font-semibold tracking-tight sm:inline">
								Obsidianator
							</span>
							{vault.name && (
								<>
									<span className="hidden text-border sm:inline">/</span>
									<span className="max-w-[96px] truncate text-sm text-muted-foreground sm:max-w-[160px]">
										{vault.name}
									</span>
								</>
							)}
						</div>

						<div className="min-w-[4px] flex-1" />

						{/* View toggle — segmented control */}
						<div className="flex shrink-0 items-center rounded-md border border-border bg-muted p-0.5">
							{(["notes", "graph"] as const).map((v) => (
								<button
									type="button"
									key={v}
									onClick={() => setView(v)}
									aria-label={v === "notes" ? "Notes view" : "Graph view"}
									aria-pressed={view === v}
									className={cn(
										"flex h-8 items-center gap-1.5 rounded px-2.5 text-xs font-medium transition-all sm:h-6",
										view === v
											? "bg-background text-foreground shadow-sm"
											: "text-muted-foreground hover:text-foreground",
									)}
								>
									{v === "notes" ? (
										<FileText className="h-3.5 w-3.5" />
									) : (
										<GitGraph className="h-3.5 w-3.5" />
									)}
									<span className="hidden sm:inline capitalize">{v}</span>
								</button>
							))}
						</div>

						{/* Search */}
						<button
							type="button"
							onClick={() => setSearchOpen(true)}
							aria-label="Search notes"
							className="flex h-9 w-9 shrink-0 items-center justify-center gap-2 rounded-md border border-border bg-background text-xs text-muted-foreground transition-colors hover:border-foreground/20 hover:text-foreground sm:h-7 sm:w-auto sm:px-2.5"
						>
							<Search className="h-3.5 w-3.5" />
							<span className="hidden sm:inline">Search…</span>
							<kbd className="hidden sm:flex items-center gap-0.5 rounded border border-border bg-muted px-1 py-px font-mono text-[10px]">
								⌘K
							</kbd>
						</button>

						{/* Theme toggle */}
						<Tooltip>
							<TooltipTrigger asChild>
								<button
									type="button"
									onClick={() => setDark((d) => !d)}
									aria-label={
										dark ? "Switch to light mode" : "Switch to dark mode"
									}
									className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground sm:h-7 sm:w-7"
								>
									{dark ? (
										<Sun className="h-4 w-4" />
									) : (
										<Moon className="h-4 w-4" />
									)}
								</button>
							</TooltipTrigger>
							<TooltipContent>
								{dark ? "Light mode" : "Dark mode"}
							</TooltipContent>
						</Tooltip>

						{/* Right sidebar toggle */}
						<Tooltip>
							<TooltipTrigger asChild>
								<button
									type="button"
									onClick={() => setRightSidebarOpen((v) => !v)}
									aria-label={
										rightSidebarOpen
											? "Hide details panel"
											: "Show details panel"
									}
									className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground sm:h-7 sm:w-7"
								>
									<PanelRight className="h-4 w-4" />
								</button>
							</TooltipTrigger>
							<TooltipContent>
								{rightSidebarOpen ? "Hide panel" : "Show panel"}
							</TooltipContent>
						</Tooltip>
					</header>

					{/* ── Content ──────────────────────────────────────────────────── */}
					<Layout
						vault={v}
						view={view}
						sidebarOpen={sidebarOpen}
						onSidebarClose={() => setSidebarOpen(false)}
						rightSidebarOpen={rightSidebarOpen}
						onRightPanelClose={() => setRightSidebarOpen(false)}
						isDark={dark}
						activeNoteId={resolvedActiveNoteId}
						onNoteSelect={(noteId, anchor) => {
							setActiveNoteId(noteId);
							setView("notes");
							pushHistory(noteId, anchor);
							// Push a real browser history entry so the browser's own back button works
							history.pushState(null, "", noteUrl(noteId, routing));
							return anchor;
						}}
						activeCanvasId={activeCanvasId}
						onCanvasSelect={(canvas) => {
							setActiveCanvasId(canvas.id);
							setView("canvas");
						}}
						activeTag={activeTag}
						onTagChange={setActiveTag}
						sidebarTab={sidebarTab}
						onSidebarTabChange={setSidebarTab}
						onTagClick={handleTagClick}
					/>
				</div>

				<SearchDialog
					open={searchOpen}
					onOpenChange={setSearchOpen}
					vault={v}
					onSelectNote={(note) => {
						setActiveNoteId(note.id);
						setView("notes");
						pushHistory(note.id);
						setSearchOpen(false);
					}}
				/>
			</TooltipProvider>
		</NoteContentContext.Provider>
	);
}
