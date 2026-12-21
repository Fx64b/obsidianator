---
title: Installation
description: How to install Obsidianator from prebuilt GitHub release binaries or build from source.
date: 2026-12-10
tags:
  - getting-started
  - install
aliases:
  - Install
category: Getting Started
---

Obsidianator ships as a single self-contained binary with the web frontend embedded inside it. You can download a prebuilt binary from [GitHub Releases](https://github.com/Fx64b/obsidianator/releases/latest) or build it from source.

## Prebuilt Binaries

Every release publishes stripped binaries for the four major desktop/server targets:

| Platform | Architecture | Binary |
| --- | --- | --- |
| Linux | `amd64` | `obsidianator-linux-amd64` |
| macOS (Apple Silicon) | `arm64` | `obsidianator-darwin-arm64` |
| macOS (Intel) | `amd64` | `obsidianator-darwin-amd64` |
| Windows | `amd64` | `obsidianator-windows-amd64.exe` |

On macOS and Linux, make the binary executable and place it on your `PATH`:

```bash
chmod +x obsidianator-darwin-arm64
sudo mv obsidianator-darwin-arm64 /usr/local/bin/obsidianator
obsidianator --version
```

> [!TIP] Zero runtime dependencies
> Once installed, Obsidianator does **not** require Node.js, pnpm, or a separate asset folder at runtime. The compiled SPA lives inside the binary itself.

## Building from Source

Building from source requires **Go 1.26+**, **Node.js 22+**, and **pnpm 10+**:

```bash
git clone https://github.com/Fx64b/obsidianator.git
cd obsidianator
make all      # builds web/ into static/, then compiles the Go binary
make install  # installs obsidianator into $GOPATH/bin
```

If you only need to cross-compile release artifacts for all platforms:

```bash
make release  # outputs stripped binaries to ./release/
```

## Next Steps

Once `obsidianator --version` prints the installed version, head to [[Quick Start]] to preview your vault locally or export your first static site.
