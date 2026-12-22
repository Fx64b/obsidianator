import Fuse from "fuse.js";
import { CornerDownLeft, FileText, Search, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
	hasFilters,
	isEmptyQuery,
	noteMatchesFilters,
	parseSearchQuery,
} from "@/lib/search";
import { cn } from "@/lib/utils";
import type { Note, VaultData } from "@/types";

function getExcerpt(plainText: string, query: string): string | null {
	if (!query.trim() || !plainText) return null;
	const lower = plainText.toLowerCase();
	const idx = lower.indexOf(query.trim().toLowerCase());
	if (idx === -1) return null;
	const start = Math.max(0, idx - 40);
	const end = Math.min(plainText.length, idx + query.length + 60);
	const excerpt = plainText.slice(start, end).replace(/\s+/g, " ").trim();
	return (start > 0 ? "…" : "") + excerpt + (end < plainText.length ? "…" : "");
}

// Renders text with the first occurrence of `query` wrapped in a highlight mark.
function Highlight({
	text,
	query,
	className,
}: {
	text: string;
	query: string;
	className?: string;
}) {
	const q = query.trim();
	if (!q) return <span className={className}>{text}</span>;
	const idx = text.toLowerCase().indexOf(q.toLowerCase());
	if (idx === -1) return <span className={className}>{text}</span>;
	return (
		<span className={className}>
			{text.slice(0, idx)}
			<mark className="rounded-[2px] bg-primary/25 text-foreground not-italic px-px">
				{text.slice(idx, idx + q.length)}
			</mark>
			{text.slice(idx + q.length)}
		</span>
	);
}

interface SearchDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	vault: VaultData;
	onSelectNote: (note: Note) => void;
}

export function SearchDialog({
	open,
	onOpenChange,
	vault,
	onSelectNote,
}: SearchDialogProps) {
	const [query, setQuery] = useState("");
	const [results, setResults] = useState<Note[]>(() =>
		vault.notes.slice(0, 10),
	);
	const [idx, setIdx] = useState(0);
	const listRef = useRef<HTMLDivElement>(null);

	// Full-text search index. For a non-chunked vault, plainText already lives
	// on each note. For a chunked vault, note.plainText is empty in the index,
	// so we lazily fetch search-index.json the first time the dialog opens and
	// resolve plainText from it.
	const [searchText, setSearchText] = useState<Map<string, string> | null>(
		null,
	);
	useEffect(() => {
		if (!open || !vault.chunked || searchText) return;
		let cancelled = false;
		fetch("./search-index.json")
			.then((r) => (r.ok ? r.json() : []))
			.then((entries: { id: string; plainText: string }[]) => {
				if (cancelled) return;
				setSearchText(new Map(entries.map((e) => [e.id, e.plainText])));
			})
			.catch(() => {
				if (!cancelled) setSearchText(new Map());
			});
		return () => {
			cancelled = true;
		};
	}, [open, vault.chunked, searchText]);

	const plainTextOf = useCallback(
		(note: Note) =>
			vault.chunked ? (searchText?.get(note.id) ?? "") : note.plainText,
		[vault.chunked, searchText],
	);

	const fuse = useMemo(
		() =>
			new Fuse(vault.notes, {
				keys: [
					{ name: "title", weight: 2 },
					{ name: "tags", weight: 1.5 },
				],
				threshold: 0.35,
			}),
		[vault.notes],
	);

	useEffect(() => {
		if (!open) {
			setQuery("");
			setIdx(0);
		} else setResults(vault.notes.slice(0, 10));
	}, [open, vault.notes]);

	// Parsed query: structured filters (tag:/path:/title:/line:) + free text.
	const parsed = useMemo(() => parseSearchQuery(query), [query]);

	useEffect(() => {
		if (isEmptyQuery(parsed)) {
			setResults(vault.notes.slice(0, 10));
			setIdx(0);
			return;
		}

		// Narrow to notes matching the structured filters first.
		const candidates = hasFilters(parsed)
			? vault.notes.filter((n) => noteMatchesFilters(n, parsed, plainTextOf(n)))
			: vault.notes;

		if (!parsed.text) {
			setResults(candidates.slice(0, 50));
			setIdx(0);
			return;
		}

		const candidateIds = new Set(candidates.map((n) => n.id));
		const lq = parsed.text.toLowerCase();
		const fuseHits = fuse
			.search(parsed.text)
			.map((r) => r.item)
			.filter((n) => candidateIds.has(n.id));
		const fuseIds = new Set(fuseHits.map((n) => n.id));
		const contentHits = candidates.filter(
			(n) => !fuseIds.has(n.id) && plainTextOf(n).toLowerCase().includes(lq),
		);
		setResults([...fuseHits, ...contentHits].slice(0, 12));
		setIdx(0);
	}, [parsed, vault.notes, fuse, plainTextOf]);

	useEffect(() => {
		const el = listRef.current?.children[idx] as HTMLElement | undefined;
		el?.scrollIntoView({ block: "nearest" });
	}, [idx]);

	const select = useCallback(
		(note: Note) => {
			onSelectNote(note);
			onOpenChange(false);
		},
		[onSelectNote, onOpenChange],
	);

	const onKey = (e: React.KeyboardEvent) => {
		if (e.key === "ArrowDown") {
			e.preventDefault();
			setIdx((i) => Math.min(i + 1, results.length - 1));
		}
		if (e.key === "ArrowUp") {
			e.preventDefault();
			setIdx((i) => Math.max(i - 1, 0));
		}
		if (e.key === "Enter") {
			e.preventDefault();
			if (results[idx]) select(results[idx]);
		}
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent
				className="w-[calc(100vw-1.5rem)] max-w-2xl sm:max-w-2xl top-[10%] translate-y-0 sm:top-1/2 sm:-translate-y-1/2 grid-cols-[minmax(0,1fr)] overflow-hidden p-0 gap-0"
				showCloseButton={false}
			>
				<DialogTitle className="sr-only">Search</DialogTitle>

				{/* Input */}
				<div className="flex min-w-0 items-center gap-2 border-b border-border px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
					<Search className="h-4 w-4 shrink-0 text-muted-foreground" />
					<input
						autoFocus
						value={query}
						onChange={(e) => setQuery(e.target.value)}
						onKeyDown={onKey}
						placeholder="Search… (try tag:, path:, title:)"
						className="flex-1 min-w-0 bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-sm"
					/>
					{query && (
						<button
							type="button"
							onClick={() => setQuery("")}
							className="shrink-0 px-1.5 py-1 text-xs text-muted-foreground hover:text-foreground"
						>
							Clear
						</button>
					)}
					<button
						type="button"
						onClick={() => onOpenChange(false)}
						aria-label="Close search"
						className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground sm:h-7 sm:w-7"
					>
						<X className="h-4 w-4" />
					</button>
				</div>

				{/* Results */}
				<ScrollArea className="max-h-[min(320px,55dvh)] [&>[data-slot=scroll-area-viewport]>div]:!block [&>[data-slot=scroll-area-viewport]>div]:!min-w-0">
					<div ref={listRef} className="min-w-0">
						{results.length === 0 ? (
							<p className="py-12 text-center text-sm text-muted-foreground">
								No results for "{query}"
							</p>
						) : (
							results.map((note, i) => (
								<button
									type="button"
									key={note.id}
									onClick={() => select(note)}
									className={cn(
										"flex w-full min-w-0 items-center gap-3 px-3 py-2.5 text-left transition-colors sm:px-4",
										i === idx ? "bg-accent" : "hover:bg-accent/50",
									)}
								>
									<FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
									<div className="flex-1 min-w-0">
										<p className="truncate text-sm font-medium">
											<Highlight text={note.title} query={parsed.text} />
										</p>
										{note.folder && (
											<p className="mt-0.5 truncate text-xs text-muted-foreground">
												{note.folder}
											</p>
										)}
										{(() => {
											const ex = getExcerpt(plainTextOf(note), parsed.text);
											return ex ? (
												<p className="mt-0.5 truncate text-xs text-muted-foreground/70">
													<Highlight text={ex} query={parsed.text} />
												</p>
											) : null;
										})()}
									</div>
									{i === idx && (
										<CornerDownLeft className="hidden h-3.5 w-3.5 shrink-0 text-muted-foreground sm:block" />
									)}
								</button>
							))
						)}
					</div>
				</ScrollArea>

				{/* Footer */}
				<div className="flex items-center gap-4 border-t border-border px-3 py-2 text-[11px] text-muted-foreground sm:px-4 sm:text-[10px]">
					<span className="hidden sm:inline">
						<kbd className="font-mono">↑↓</kbd> navigate
					</span>
					<span className="hidden sm:inline">
						<kbd className="font-mono">↵</kbd> open
					</span>
					<span className="hidden sm:inline">
						<kbd className="font-mono">esc</kbd> close
					</span>
					<span className="ml-auto">
						{results.length} result{results.length !== 1 ? "s" : ""}
					</span>
				</div>
			</DialogContent>
		</Dialog>
	);
}
