---
title: serve Command
description: Complete CLI reference for obsidianator serve — in-memory vault preview with SSE live reload.
date: 2026-12-12
tags:
  - cli
  - reference
  - live-reload
aliases:
  - obsidianator serve
command: serve
category: CLI Reference
---

The `serve` command parses an Obsidian vault into memory and serves it over HTTP without writing any files to disk.

```bash
obsidianator serve <vault-path> [flags]
```

## Flags

| Flag | Short | Default | Description |
| --- | --- | --- | --- |
| `--host` | — | `127.0.0.1` | Address to bind to (pass `0.0.0.0` to expose on LAN) |
| `--port` | — | `3000` | Port to listen on |
| `--watch` | `-w` | `false` | Watch vault files and live-reload connected browsers via SSE |
| `--include` | — | `[]` | Restrict to specific folders or files (repeatable) |
| `--published-only` | — | `false` | Serve only notes with `publish: true` frontmatter |

## How In-Memory Serving Works

1. Embedded frontend assets (`index.html`, JS, CSS, fonts) are served directly from Go's `embed.FS`.
2. `/vault-data.json` is serialized in memory and served with `Cache-Control: no-store`.
3. Per-note path routes (`/<note-id>.html`) are rendered on the fly so path-based navigation matches a static export.
4. Attachments under `/files/` are proxied from disk **only** if they belong to the active parsed/filtered attachment allowlist, contain no hidden dot-segments (such as `.trash` or `.obsidian`), resolve inside the vault after symlink evaluation, and carry an allowlisted extension.

## Live Reload (`--watch`)

Passing `-w` / `--watch` starts an `fsnotify` watcher over all non-hidden vault directories (dynamically watching newly created subdirectories as well). File changes are debounced over `400ms`, re-parsed atomically, and broadcast over `/reload` via Server-Sent Events (capped at 100 concurrent subscribers).

```bash
# Preview only notes marked publish: true with automatic reload
obsidianator serve ./my-vault --published-only --watch --port 8080
```

> [!WARNING] Exposing on your local network
> By default, Obsidianator binds strictly to `127.0.0.1` and enforces `Host` header validation to prevent DNS rebinding (see [[Security Model]]). Passing `--host 0.0.0.0` makes the entire vault reachable from any device on the network **without authentication** — only use it on trusted networks.

## Related

- [[export Command]] — generate static HTML and JSON artifacts on disk
- [[Filtering and Scoping]] — combine `--include` and `--published-only`
- [[System Architecture]] — details on the SSE broker and `liveVault` state
