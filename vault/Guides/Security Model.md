---
title: Security Model
description: Defense-in-depth protections built into Obsidianator's local server, static exports, Markdown pipeline, and Canvas renderer.
date: 2026-12-20
tags:
  - guides
  - security
aliases:
  - Security
category: Guides
---

Obsidianator is designed for **safe local browsing** and **defense-in-depth static publishing**, even when opening shared vaults or untrusted note content.

## Local Server Protections

All three built-in HTTP server paths (`serve`, `export --serve`, `export --watch`) share the same hardened `http.Server` wrapper:

- **Loopback by default** — listeners bind to `127.0.0.1` unless you explicitly opt into network access with `--host 0.0.0.0`.
- **DNS-rebinding protection** — a `validateHost` middleware rejects requests with foreign `Host` headers (`403 Forbidden`) whenever bound to loopback or a specific interface, preventing malicious websites from exfiltrating `http://localhost:3000/vault-data.json` via DNS rebinding.
- **Slowloris timeouts** — `ReadHeaderTimeout` (10s) and `IdleTimeout` (2m) bound stalled connections while keeping long-lived `/reload` SSE streams open (capped at 100 concurrent subscribers).
- **Strict HTTP headers** — `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, and a tight `Content-Security-Policy` (`default-src 'self'`, `frame-ancestors 'none'`).

## Attachment & Path Safety

- **Parser & export containment** — symlinks escaping the vault root are rejected via `filepath.EvalSymlinks`, and hidden directories (`.obsidian`, `.trash`) are skipped.
- **`/files/` allowlist** — in `serve` mode, `/files/` rejects dot-prefixed segments, checks membership against the active filtered `data.Attachments` allowlist (so `--published-only` and `--include` cannot be bypassed), and enforces an extension allowlist (blocking `.html` and scripts).
- **SVG sandboxing** — direct requests to `/files/*.svg` receive `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; sandbox`, neutralizing embedded scripts while keeping `<img src="./files/diagram.svg">` rendering intact.

## Frontend & Exported Site Hardening

- **Exported static CSP** — production Vite builds embed a `<meta http-equiv="Content-Security-Policy">` tag into `index.html` and every pre-rendered `<note-id>.html` page so third-party static hosts enforce the same baseline policy.
- **Sanitized Markdown pipeline** — notes pass through `rehype-raw` → `rehype-sanitize` (explicit allowlist schema) → KaTeX → `highlight.js`, paired with an allowlist-based `safeUrlTransform` that rejects `javascript:`, `vbscript:`, `data:`, protocol-relative `//`, and `..` traversal in PDF embeds.
- **Strict Mermaid & Canvas rendering** — Mermaid runs with `securityLevel: "strict"`; Canvas link nodes allow only `http:` / `https:` URLs, and Canvas colors accept only preset digits or valid hex strings.
- **Pre-rendered SEO pages** — rendered with `goldmark` without `html.WithUnsafe()`, automatically omitting raw HTML and dangerous URL schemes.

## Related

- [[Password Protection]] — client-side PBKDF2-SHA256 + AES-256-GCM exports
- [[Filtering and Scoping]] — preventing private notes from leaking into public exports
- [[System Architecture]] — how components fit together
