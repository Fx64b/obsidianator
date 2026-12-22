---
title: Publishing and SEO
description: Publish an Obsidian vault to Vercel, GitHub Pages, or Netlify with pre-rendered HTML pages, OpenGraph metadata, sitemaps, and RSS feeds.
date: 2026-12-18
tags:
  - guides
  - publishing
  - seo
  - vercel
aliases:
  - Publishing
  - SEO
category: Guides
---

Obsidianator exports are plain static files with relative asset paths - they work identically at a domain root (`/`) or inside a subpath (such as `/docs/` or a GitHub Pages repository path).

## Pre-Rendered Note Pages

Even without extra flags, `obsidianator export` writes a flat `<note-id>.html` page for every note (reserving `index-note.html` if a note is named `index`). Each page includes:

- Per-note `<title>` (`<Note Title> - <Vault Name>`)
- `<meta name="description">` from frontmatter `description` or a 160-character plain-text excerpt
- OpenGraph tags (`og:type`, `og:title`, `og:description`, `og:site_name`, plus `article:published_time` / `article:modified_time`)
- Pre-rendered `<article>` HTML with followable internal wikilinks inside `#root` so crawlers index your vault without executing JavaScript
- `data-note-id` and `data-routing="path"` attributes on `#root` so the React SPA hydrates directly into path-based routing without inline scripts

## Sitemap, `robots.txt` & RSS Feed

Supply `--base-url` (and optionally `--feed`) to generate canonical tags and discovery files:

```bash
obsidianator export ./vault --output ./dist \
  --published-only \
  --base-url https://notes.example.com \
  --feed
```

This writes:
- `<link rel="canonical">` and `og:url` on every note page
- `sitemap.xml` with `lastmod` timestamps
- `robots.txt` pointing crawlers to the sitemap
- `feed.xml` (RSS 2.0) listing the 20 most recently created notes

## Automated Publishing with GitHub Actions + Vercel

You can keep your Obsidian vault in Git and have GitHub Actions rebuild the static export on every push to `main`:

```yaml
name: Rebuild Docs Showcase
on:
  push:
    branches: [main]
    paths: ["vault/**"]

permissions:
  contents: write

jobs:
  export:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - name: Export vault
        run: ./obsidianator export vault --output site/docs
      - name: Commit updated output
        run: |
          git add site/docs
          git diff --cached --quiet || (git commit -m "chore(docs): rebuild showcase vault" && git push)
```

Connect the repository to Vercel with `outputDirectory: "site"` in `vercel.json`, and every push deploys both your landing page and updated vault automatically.

## Related

- [[export Command]] - all export flags and `--chunked` mode for large vaults
- [[Filtering and Scoping]] - keep private notes out of public builds
- [[Password Protection]] - publish private vaults on public static hosts
