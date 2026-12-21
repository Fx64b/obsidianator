---
title: Canvas Boards
description: Render Obsidian .canvas files (JSON Canvas spec) as interactive pan-and-zoom spatial boards.
date: 2026-12-17
tags:
  - features
  - canvas
aliases:
  - JSON Canvas
  - Canvas
category: Features
---

Obsidianator natively parses `.canvas` files following the open [JSON Canvas](https://jsoncanvas.org) specification and renders them as interactive spatial boards.

> [!TIP] Try it right now
> Open **Architecture Map** in the **Canvases** section at the top of the left sidebar to explore a live canvas board built for this documentation vault. Drag the background to pan, scroll to zoom, and click any note card to jump straight to that page.

## Supported Node & Edge Types

| Element | Rendering Behavior |
| --- | --- |
| **Text nodes** | Rendered as sanitized Markdown with working `[[Wikilinks]]` |
| **File nodes (`.md`)** | Resolved to internal note IDs with title, excerpt preview, and click-to-navigate |
| **File nodes (images)** | Displayed directly from vault attachments (`./files/...`) |
| **Link nodes** | Rendered as external cards (`http://` and `https://` URLs only; unsafe schemes are blocked) |
| **Groups** | Tinted containers with label badges positioned behind cards |
| **Edges** | Smooth cubic Bezier curves with side auto-inference, arrowheads, preset/hex colors, and labels |

## Privacy & Filtering on Canvases

When you export or serve with `--include` or `--published-only` (see [[Filtering and Scoping]]), Obsidianator strips any canvas file node whose target note was excluded — along with every edge connected to it — so private note paths and titles never leak through a canvas board.

## Security Hardening

- Only Obsidian preset digits (`"1"`–`"6"`) and valid hex colors (`#RGB`, `#RRGGBB`, `#RRGGBBAA`) are accepted for node/edge styling.
- Link cards validate URLs via `http:` / `https:` allowlisting, rendering non-HTTP URLs as inert text rather than clickable anchors (see [[Security Model]]).
