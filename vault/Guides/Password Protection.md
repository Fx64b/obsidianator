---
title: Password Protection
description: Encrypt an exported Obsidianator vault client-side using PBKDF2-SHA256 and AES-256-GCM so it can be hosted safely on any static host.
date: 2026-12-19
tags:
  - guides
  - security
  - encryption
aliases:
  - Encryption
  - Encrypted Exports
category: Guides
---

Sometimes you want to host a personal or team vault on a static host (Vercel, GitHub Pages, S3, Netlify) without setting up authentication servers. Obsidianator supports **client-side AES-256-GCM encryption** for `vault-data.json`.

## Usage

Prefer passing the password via the `OBSIDIANATOR_PASSWORD` environment variable so it does not appear in shell history or process listings (`ps`):

```bash
OBSIDIANATOR_PASSWORD="correct horse battery staple" \
  obsidianator export ./private-vault --output ./dist
```

You can also pass `--password` directly when scripting in an isolated environment.

## Cryptographic Design

Obsidianator uses the browser's built-in **Web Crypto API** (zero third-party crypto libraries) paired with Go's standard `crypto/pbkdf2` and `crypto/aes` packages:

- **Key derivation:** PBKDF2-HMAC-SHA256 with a fresh random 16-byte salt and `600,000` iterations (OWASP recommended baseline)
- **Cipher:** AES-256-GCM with a fresh random 12-byte nonce and 128-bit authentication tag
- **Envelope validation:** The frontend validates `kdf === "pbkdf2-sha256"` and bounds iteration counts (`10,000`–`5,000,000`) before invoking `crypto.subtle.deriveKey`

```mermaid
sequenceDiagram
    participant U as Visitor Browser
    participant H as Static Host (CDN)
    U->>H: GET /index.html & /vault-data.json
    H-->>U: Encrypted JSON envelope (salt, iv, ciphertext)
    U->>U: Prompt user for password
    U->>U: PBKDF2-SHA256 (600k iter) → 256-bit key
    U->>U: AES-256-GCM decrypt & verify tag
    U->>U: Hydrate full React vault in memory
```

## Important Caveats

> [!WARNING] What is (and is not) encrypted
> - `vault-data.json` (all note bodies, titles, tags, frontmatter, graph edges, and canvases) is encrypted inside the JSON envelope.
> - Because plaintext cannot exist on disk, `--password` disables pre-rendered `<note>.html` SEO pages, `sitemap.xml`, `feed.xml`, and `--chunked` mode.
> - Binary attachment files copied under `files/` are **not** individually encrypted — avoid sensitive attachments if hosting publicly.
> - The password is never stored anywhere; if lost, the exported data cannot be recovered.

See [[Security Model]] for the full browser and server threat model.
