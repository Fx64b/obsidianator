---
title: Obsidian Syntax Support
description: Complete overview of Markdown, Obsidian-flavored syntax, callouts, transclusion, math, Mermaid diagrams, and embeds supported by Obsidianator.
date: 2026-12-15
tags:
  - features
  - markdown
  - syntax
aliases:
  - Syntax Support
  - Markdown Features
category: Features
---

Obsidianator renders GitHub Flavored Markdown alongside Obsidian's native syntax extensions - preprocessed safely through `rehype-raw` → `rehype-sanitize` → KaTeX → `highlight.js`.

## Wikilinks & Hover Previews

Links resolve through a 4-tier lookup: **exact title** → **case-insensitive title** → **frontmatter alias** → **basename slug suffix**. Hover any wikilink below to see its live preview card:

- Standard link: [[Quick Start]]
- Aliased link via frontmatter: [[Install]] or custom label [[export Command|the export CLI]]
- Section anchor link: [[serve Command#Live Reload (--watch)|Live Reload section]]
- Block reference link: [[Quick Start#^quickstart-commands|Export command snippet]]

## Transclusion (Full, Heading, and Block Embeds)

Use `![[Note]]`, `![[Note#Heading]]`, or `![[Note#^block-id]]` to transclude content inline. Here is a live block transclusion pulled directly from [[Quick Start]]:

![[Quick Start#^quickstart-commands]]

## Callouts & Admonitions

Standard Obsidian callouts (`NOTE`, `INFO`, `TIP`, `HINT`, `SUCCESS`, `WARNING`, `DANGER`, `ERROR`, `BUG`, `EXAMPLE`, `QUOTE`) and legacy `ad-*` code-fence admonitions are supported, including collapsible blocks with `-`:

> [!TIP]- Click to expand: How callouts are parsed
> Callout headers (`> [!TYPE]`) are converted to sanitized sentinel elements during preprocessing and rendered as styled, accessible React callout cards with icons and optional collapse toggles.

## Inline Formatting, Footnotes & Custom Checkboxes

Obsidianator supports ==highlighted text==, superscripts like 2^10^, subscripts like H~2~O, and footnotes[^1]. Custom Obsidian task statuses also render with dedicated visual markers:

- [x] Core Markdown & GFM tables
- [/] Live-reloading local server (`--watch`)
- [!] Host-header DNS-rebinding guard
- [*] Client-side AES-256-GCM encryption
- [?] Optional `--chunked` lazy loading for large vaults
- [>] Pre-rendered HTML pages for search crawlers
- [-] External runtime dependencies (none required)

[^1]: Footnote references keep their back-navigation IDs so clicking the return arrow scrolls smoothly back to the paragraph.

## Math (KaTeX)

Inline expressions like $O(|V| + |E|)$ and display equations render natively via KaTeX:

$$
\text{DK} = \text{PBKDF2}\bigl(\text{HMAC-SHA256},\; P,\; S,\; c = 600\,000,\; dkLen = 32\bigr)
$$

## Mermaid Diagrams

Fenced `mermaid` blocks render client-side with `securityLevel: "strict"` and automatically adapt to light and dark mode:

```mermaid
flowchart LR
    A[Vault .md & .canvas] --> B[Go Parser]
    B --> C{Filter & Gate}
    C -->|--include / publish| D[VaultData JSON]
    D --> E[Static Export]
    D --> F[In-Memory Server]
```

## Media & PDF Embeds

- **Images** (`png`, `jpg`, `gif`, `svg`, `webp`, `avif`) support Obsidian size modifiers (`![[diagram.png|480]]`) and open in a full-screen lightbox on click.
- **PDFs** (`![[manual.pdf]]`) render inline with page navigation using a locally bundled `pdfjs-dist` worker - no external CDN requests.
- **Code blocks** render with `highlight.js` theme switching (GitHub Light / GitHub Dark) and a one-click copy button.
