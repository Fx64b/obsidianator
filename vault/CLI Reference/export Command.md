---
title: export Command
description: Complete CLI reference for obsidianator export - static site generation, SEO, RSS feeds, chunked loading, and password encryption.
date: 2026-12-13
tags:
  - cli
  - reference
  - export
aliases:
  - obsidianator export
command: export
category: CLI Reference
---

The `export` command parses an Obsidian vault and writes a portable, self-contained static website to disk.

```bash
obsidianator export <vault-path> [flags]
```

## Flags

| Flag | Short | Default | Description |
| --- | --- | --- | --- |
| `--output` | `-o` | `./dist` | Destination directory for exported files |
| `--serve` | - | `false` | Serve the output directory after exporting |
| `--watch` | `-w` | `false` | Watch the vault, re-export on changes, and serve with live reload |
| `--host` | - | `127.0.0.1` | Bind address (used with `--serve` or `--watch`) |
| `--port` | - | `3000` | Port to serve on (used with `--serve` or `--watch`) |
| `--include` | - | `[]` | Include only specific files or folders (repeatable) |
| `--published-only` | - | `false` | Export only notes with `publish: true` frontmatter |
| `--base-url` | - | `""` | Absolute `http://` or `https://` URL for canonical tags, `sitemap.xml`, and `robots.txt` |
| `--feed` | - | `false` | Generate an RSS 2.0 `feed.xml` of the 20 most recently created notes (requires `--base-url`) |
| `--chunked` | - | `false` | Split `vault-data.json` into a lightweight metadata index + `notes/<id>.json` + `search-index.json` |
| `--password` | - | `""` | Encrypt `vault-data.json` with AES-256-GCM; also reads `OBSIDIANATOR_PASSWORD` |

## Flag Rules & Combinations

- `--feed` requires `--base-url` because RSS entries need absolute item URLs.
- `--base-url` must begin with `http://` or `https://` and contain no whitespace.
- `--password` (or `OBSIDIANATOR_PASSWORD`) **cannot** be combined with `--chunked`, `--base-url`, or `--feed` - pre-rendered SEO pages and chunk indexes would leak plaintext.

## Common Examples

```bash
# Public digital garden with SEO, sitemap, robots.txt, and RSS feed
obsidianator export ./vault -o ./dist \
  --published-only \
  --base-url https://notes.example.com \
  --feed

# Large vault (1,000+ notes) with lazy on-demand note chunks
obsidianator export ./vault -o ./dist --chunked

# Private password-protected static export (avoids password in process argv)
OBSIDIANATOR_PASSWORD="correct horse battery staple" \
  obsidianator export ./vault -o ./dist
```

> [!INFO]- What happens in `--chunked` mode?
> In `--chunked` mode, `vault-data.json` sets `"chunked": true` and omits every note's `content` and `plainText`. The sidebar, graph, canvases, and title search become interactive immediately. Opening a note fetches `./notes/<id>.json` (and prefetches linked notes for instant hover previews), while opening Command Search (`⌘K`) lazily loads `./search-index.json`.

## Related

- [[serve Command]] - zero-disk in-memory preview
- [[Filtering and Scoping]] - `--include` and `--published-only`
- [[Publishing and SEO]] - deploying exports to Vercel, GitHub Pages, or Netlify
- [[Password Protection]] - client-side vault encryption
