---
summary: Public repo prep. Harden the repo's settings, rules and CI, and add a contributing guide and a vision discussion, for a public repo.
updated: 2026-12-04
---

# Public repo prep

## Why

Once the repo is public, anyone can open a PR, run a workflow on a fork or read every file in the history. The owner wants the settings and CI hardened first, a contributing guide for newcomers, and a discussion that says what the project is for. The owner and a session set them up together in GitHub, from the list in [issue #1](https://github.com/alanbsmith/repo-cortex/issues/1).

## Why now

It's the first milestone because publishing to npm and the docs both assume a public repo: the package's `repository` link, provenance and the docs all point at it.

## Done when

The repo is public, the settings in [issue #1](https://github.com/alanbsmith/repo-cortex/issues/1) are on, the rulesets protect `main` and `v*` tags, CONTRIBUTING.md and SECURITY.md exist, and the vision discussion is posted and linked from the cortex.

## Log

- 2026-12-02: milestone planned with the owner; a session created [epic #9](https://github.com/alanbsmith/repo-cortex/issues/9) and its issues. Integration branch: `release/public-prep`.
- 2026-12-02: settings are set up together in GitHub, not kept as code, and the ones that work on a private repo were applied. Lesson: GitHub applies allowed-action patterns only to public repos, so that setting waits.
- 2026-12-04: the repo is public. An audit of its history, branches and issues found no secrets.
- 2026-12-04: milestone done. PR #25 merged, and the [vision discussion](https://github.com/alanbsmith/repo-cortex/discussions/26) is posted and linked from the cortex. Lesson: doing the settings while the repo was private got cumbersome, so the repo went public and the bootstrap build went to npm before the README pass. The issues had to be rewritten to match.
