---
title: Quick Start
description: Serve an Obsidian vault locally with live reload or export a static site in under a minute.
date: 2026-12-11
tags:
  - getting-started
  - cli
aliases:
  - Getting Started
category: Getting Started
---

Once [[Installation|Obsidianator is installed]], you can explore a vault in your browser or build a static site in one command.

## 1. Preview a Vault Locally

To browse a vault immediately without writing any files to disk, use `serve` with `--watch`:

```bash
obsidianator serve ./my-vault --watch
```

This parses the vault into memory, starts a local HTTP server at `http://127.0.0.1:3000`, and opens a Server-Sent Events (`/reload`) stream so edits in Obsidian refresh your browser automatically.

## 2. Export a Static Site

When you are ready to publish or archive a vault, run `export`:

```bash
obsidianator export ./my-vault --output ./dist
```
^quickstart-commands

Obsidianator writes a self-contained directory:

```text
dist/
├── index.html            # SPA entry point (with CSP meta tag)
├── vault-data.json       # Parsed notes, graph edges, folders, canvases
├── <note-id>.html        # Pre-rendered SEO page for every note
├── assets/               # Bundled JS, CSS, fonts, KaTeX & PDF worker
└── files/                # Allowlisted vault attachments (images, PDFs, media)
```

> [!TIP] Preview the exported directory
> Add `--serve` (or `--watch` for live re-export + reload) to verify the exact files written to `./dist`:
>
> ```bash
> obsidianator export ./my-vault --output ./dist --serve
> ```

## 3. Common Next Workflows

- **Publish only selected notes** — add `publish: true` to note frontmatter and pass `--published-only` (see [[Filtering and Scoping]]).
- **Generate SEO metadata and RSS** — pass `--base-url https://notes.example.com --feed` (see [[Publishing and SEO]]).
- **Share a private vault on a static host** — encrypt with `OBSIDIANATOR_PASSWORD` (see [[Password Protection]]).
- **Optimize large vaults** — add `--chunked` to split note bodies into on-demand JSON chunks (see [[export Command]]).
