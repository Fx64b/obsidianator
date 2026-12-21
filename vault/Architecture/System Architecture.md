---
title: System Architecture
description: Internal architecture of Obsidianator's Go vault parser, exporter, live-reload server, and embedded React SPA.
date: 2026-12-21
tags:
  - architecture
  - internals
  - go
  - react
aliases:
  - Architecture
category: Architecture
---

Obsidianator combines a fast, dependency-free **Go CLI** with an embedded **React 19 + Vite + Tailwind CSS v4** frontend. You can also explore this visually on the **Architecture Map** canvas in the sidebar.

## High-Level Pipeline

```mermaid
flowchart TD
    V[Obsidian Vault on Disk] --> P[internal/vault Parser]
    P --> F[FilterVaultData & FilterPublished]
    F --> M{Mode}
    M -->|export| E[internal/export.Export]
    M -->|serve| S[internal/export.ServeInMemory]
    E --> D[Static dir: index.html, vault-data.json, *.html, files/]
    S --> H[HTTP Server: embed.FS + in-memory JSON + /files/ + SSE /reload]
    D --> SPA[Client-Side React SPA]
    H --> SPA
```

## Go Backend (`internal/`)

### Vault Parser (`internal/vault/`)
Pure filesystem reader with no write side effects:
- **Walk & parse** — reads `.md` notes, `.canvas` JSON documents, and recognized attachments while skipping hidden directories and out-of-vault symlinks.
- **Stable note IDs** — `pathToID` converts relative paths into lowercase URL-safe slugs.
- **3-tier wikilink resolution** — resolves `[[links]]` by exact title, case-insensitive title, then deterministic basename slug suffix (plus frontmatter aliases).
- **4-pass folder tree** — discovers all ancestor directories, allocates folder nodes, assigns notes, and links parent ↔ child edges.
- **Post-parse filtering** — `FilterVaultData` (`--include`) and `FilterPublished` (`--published-only`) reconstruct edges, backlinks, tags, folders, attachments, and canvas nodes so excluded content never leaks.

### Exporter & HTTP Server (`internal/export/`)
- **`Export`** — copies embedded `static/` assets, verified attachments, `vault-data.json` (plain, `--chunked`, or `--password` encrypted), and pre-rendered SEO files (`<id>.html`, `sitemap.xml`, `robots.txt`, `feed.xml`).
- **`ServeInMemory`** — serves the embedded SPA and in-memory JSON without touching disk, proxies allowlisted vault attachments, and renders per-note HTML shells on the fly.
- **Watcher & SSE broker** — a shared `fsnotify` loop (`watchVaultLoop`) debounces changes over `400ms` and broadcasts `"reload"` to connected browsers over `/reload`.

## React Frontend (`web/src/`)

Once loaded, the SPA operates entirely client-side:
- **`useVaultData`** fetches `./vault-data.json`, handles encrypted envelopes via `PasswordPrompt` + `decryptEnvelope`, and subscribes to `./reload` in watch mode.
- **`useNoteContent`** transparently hydrates `./notes/<id>.json` chunks on demand when `chunked: true`.
- **`MarkdownView`** runs Obsidian-specific preprocessing (transclusion, callouts, highlights, sub/sup, block anchors, custom checkboxes) before rendering via `react-markdown`, `rehype-sanitize`, KaTeX, `highlight.js`, `mermaid`, and `react-pdf`.
- **`GraphView` & `CanvasView`** render interactive 2D force graphs and JSON Canvas spatial boards.
- **Relative asset paths** (`base: "./"`) allow the exported bundle to be deployed at any root or subpath (such as `/docs/`).

## Related

- [[Welcome]] — documentation home
- [[Security Model]] — security architecture and controls
- [[Publishing and SEO]] — deploying exports in CI/CD
