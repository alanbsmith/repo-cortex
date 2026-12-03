---
summary: The CLI scaffolds, checks, numbers decisions and lists summaries. The build-cortex skill finds the reasons, interviews the owner and writes the files.
status: accepted
decided-by: owner, on a recommendation
date: 2026-12-02
updated: 2026-12-02
---

# 0003: A CLI for the shape, a skill for the content

**Decision:** the package has two parts. The `repo-cortex` CLI does what's the same in every repo: `init` (scaffold from templates), `check`, `decision` (next number, supersession front matter), `list`, `snippet` and `skill`. The `build-cortex` skill (`skills/build-cortex/`) does what's different in every repo: survey the repo, interview the owner, write the decisions and the "Where things live" table, wire the cortex into CLAUDE.md and CI, and run a cold-read test.

**Why:** every cortex is custom in what it says and the same in how it's built. A script can't know why a repo chose pnpm, and a skill shouldn't hand-number files or hand-check links.

**Weighed:** a skill only, which would make every session re-derive the rules and check links by eye; and a generator that writes the whole cortex from the repo, which would invent reasons, the one thing a cortex must never do.

**Consequences:** the skill calls the CLI. A change to a command or flag has to be reflected in `skills/build-cortex/SKILL.md`.
