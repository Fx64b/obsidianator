---
title: Graph and Search
description: Navigate large vaults with the interactive force-directed graph, local MiniGraph, and fuzzy Command Palette search operators.
date: 2026-12-16
tags:
  - features
  - graph
  - search
aliases:
  - Graph View
  - Search
category: Features
---

Every exported or served Obsidianator vault ships with client-side graph visualization and instant full-text search - no backend search index required.

## Interactive Force Graph

Toggle the global graph at any time from the top bar or by pressing `Ctrl+G` (`⌘G` on macOS).

- **Degree-weighted nodes** - well-connected hub notes appear larger based on total incoming and outgoing links: $v = 1 + 0.5 \cdot (\deg^+(n) + \deg^-(n))$.
- **Color modes** - switch between coloring nodes by **Folder** or by **Tag**.
- **Orphans filter** - isolate notes with zero links or backlinks to spot disconnected knowledge.
- **Time-lapse slider** - scrub chronologically across note creation dates (`date` / `created` / `created_at` frontmatter or file mtime) to watch your vault grow over time.
- **Local MiniGraph** - the right sidebar displays a focused 1-hop neighborhood graph around the currently open note alongside its Table of Contents, Backlinks, and Properties.

## Command Search (`⌘K` / `Ctrl+K`)

Press `⌘K` (or `Ctrl+K`) to open the search palette. Queries combine fuzzy title/tag matching (powered by `fuse.js`) with full-text body matching and structured operators:

| Operator | Example | Matches |
| --- | --- | --- |
| `tag:` / `#` | `tag:cli` or `#security` | Notes carrying that tag (or nested subtag) |
| `path:` | `path:"CLI Reference"` | Notes whose vault path contains the phrase |
| `title:` | `title:export` | Notes whose title matches |
| `line:` | `line:PBKDF2` | Notes whose plain text contains the substring |
| Free text | `tag:guides vercel` | Combines structured filters with fuzzy + full-text ranking |

> [!TIP] Chunked vault search
> When exporting with `--chunked` (see [[export Command]]), full-text bodies are stored in `search-index.json` and fetched lazily the first time a visitor opens Command Search - keeping initial page load fast even on multi-thousand-note vaults.

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `⌘K` / `Ctrl+K` | Open Command Search |
| `⌘G` / `Ctrl+G` | Toggle Notes / Graph view |
| `Alt+←` / `Alt+→` | Navigate in-app history back / forward |
| `↑` / `↓` / `Enter` | Navigate and open search results |
| `Esc` | Close dialogs or image lightbox |
