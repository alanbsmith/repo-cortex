---
summary: The CLI parses arguments with Node's parseArgs. If the commands grow complex enough to need a library, it's commander.
status: accepted
decided-by: owner
date: 2026-12-02
updated: 2026-12-02
links: ["../../src/cli.ts"]
---

# 0008: No CLI library until the commands need one

**Decision:** `src/cli.ts` uses `parseArgs` from `node:util` and a hand-written help text. If the CLI gets complex enough to need a library, the library is commander.

**Why:** the owner doesn't want a CLI library unless it's earning its place, and prefers commander when one is.

**Consequences:** what would make it complex isn't defined. Likely signs are per-command help, flags that only some commands accept being checked, or subcommands of subcommands. Adding commander is a new decision that supersedes this one.
