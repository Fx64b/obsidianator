---
title: Welcome to Obsidianator
description: Documentation and live showcase for Obsidianator - turn any Obsidian vault into a self-contained static website or local live-reloading web app.
date: 2026-12-21
tags:
  - docs
  - overview
aliases:
  - Home
  - Obsidianator Docs
category: Overview
status: active
repository: https://github.com/Fx64b/obsidianator
---

**Obsidianator** is a single-binary Go CLI that turns an [Obsidian](https://obsidian.md) vault into a self-contained static website - or serves it directly from memory with live reload.

> [!NOTE] You are reading a live export
> This documentation site is an actual Obsidian vault (`vault/`) built by running `obsidianator export` in GitHub Actions. Try the **Graph** view (`Ctrl+G`), **Command Search** (`⌘K` / `Ctrl+K`), **Architecture Map** canvas in the sidebar, hover previews on any wikilink, or the theme toggle in the top bar.

![[pipeline-diagram.svg]]

## Why Obsidianator?

- **Single binary, zero runtime dependencies** - the compiled React frontend is embedded directly inside the Go executable via `//go:embed`.
- **Two workflows, one tool** - preview locally without writing files (`[[serve Command|serve]]`), or generate a portable static directory (`[[export Command|export]]`) ready for Vercel, GitHub Pages, Netlify, or S3.
- **Faithful Obsidian rendering** - wikilinks, backlinks, aliases, heading & block transclusion, callouts, `.canvas` boards, Mermaid diagrams, KaTeX math, PDF viewers, and interactive force graphs.
- **Publishing-grade output** - per-note pre-rendered HTML pages, canonical/OpenGraph tags, `sitemap.xml`, `robots.txt`, RSS `feed.xml`, `--published-only` gating, `--chunked` lazy loading, and client-side AES-256-GCM `--password` encryption.

## Explore the Documentation

### Getting Started
- [[Installation]] - download prebuilt binaries or compile from source
- [[Quick Start]] - serve a vault in 60 seconds and produce your first static export

### CLI Reference
- [[serve Command]] - in-memory local preview and SSE live reload
- [[export Command]] - static site generation, SEO, chunking, and encryption flags
- [[Filtering and Scoping]] - `--include` paths and `publish: true` frontmatter gating

### Features
- [[Obsidian Syntax Support]] - wikilinks, transclusion, callouts, math, Mermaid, embeds, and formatting
- [[Graph and Search]] - force-directed graph, time-lapse mode, and structured search operators
- [[Canvas Boards]] - rendering JSON Canvas (`.canvas`) files as interactive pan-and-zoom boards

### Guides & Architecture
- [[Publishing and SEO]] - deploying to Vercel, GitHub Pages, or Netlify with full search indexing
- [[Password Protection]] - client-side encrypted vaults with zero backend infrastructure
- [[Security Model]] - CSP, DNS-rebinding protection, `/files/` allowlisting, and HTML sanitization
- [[System Architecture]] - Go parser, exporter, and embedded React SPA internals
