---
summary: Where repo-cortex stands and why the current focus is the focus.
updated: 2026-12-02
---

# Now

**Version:** 0.1.0, unreleased. The repo is private on GitHub, and its work is tracked on the [Repo Cortex board](https://github.com/users/alanbsmith/projects/5).

## Focus

The repo's foundation: TypeScript on Node 26 ([decision 0006](decisions/0006-typescript-on-node-26.md)) and the owner's tooling and CI ([decision 0007](decisions/0007-the-repos-tooling.md)) are set up, and a review's fixes are in (2026-12-02). The first push to `main` comes next.

## Next

Try the [build-cortex skill](../skills/build-cortex/SKILL.md) on a second repo, Canvas Kit, and fix what it gets wrong. Then publish 0.1.0 to npm, so `npx repo-cortex` works in the skill as written.

## Why this order

A tool built from one example is only a guess at what's general, so the second repo is the test ([decision 0005](decisions/0005-check-only-what-every-cortex-shares.md) says what's assumed general today). Publishing first would lock in names and flags the second repo may show are wrong.

## Blocked or waiting

Nothing recorded. Check the board.
