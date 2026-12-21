---
title: Filtering and Scoping
description: Control exactly which notes, attachments, and canvases are exported or served using --include and --published-only.
date: 2026-12-14
tags:
  - cli
  - publishing
  - privacy
aliases:
  - Filtering
  - Published Only
category: CLI Reference
---

Most Obsidian vaults mix private scratchpads with notes worth sharing. Obsidianator provides two composable filters that work identically in both [[serve Command|serve]] and [[export Command|export]] modes.

## Path Filtering (`--include`)

Pass `--include` one or more times to restrict output to specific folders or files:

```bash
obsidianator export ./vault \
  --include "Public" \
  --include "Projects/Obsidianator.md" \
  --include "Reading List"
```

Each pattern matches if it equals a note's vault-relative path (with or without `.md`) or is a folder prefix. Attachments and `.canvas` files are filtered to the same scope.

## Frontmatter Gate (`--published-only`)

Following the Obsidian Publish convention, mark individual notes for publication in YAML frontmatter:

```yaml
---
title: Public Architecture Notes
publish: true
tags:
  - architecture
---
```

Boolean `publish: true` as well as quoted string values `"true"` and `"yes"` are accepted. Any note without it is excluded.

## Leak Prevention Guarantees

Whenever `--include` or `--published-only` is active, Obsidianator rebuilds the entire graph from scratch so private data cannot leak indirectly:

| Vault Element | Behavior When Excluded |
| --- | --- |
| Wikilinks & backlinks | Pruned if either endpoint is excluded |
| Graph edges | Only edges between included notes survive |
| Global tags & folders | Recomputed strictly from surviving notes |
| Attachments | Under `--published-only`, only attachments referenced in published notes are exported or served |
| `.canvas` file nodes | File nodes pointing to excluded notes (and edges touching them) are stripped; empty canvases are dropped |

> [!TIP] Preview before publishing
> Run `obsidianator serve ./vault --published-only --watch` to inspect the exact graph, sidebar, and attachments a public export will produce — `/files/` enforces the same attachment allowlist in serve mode.
