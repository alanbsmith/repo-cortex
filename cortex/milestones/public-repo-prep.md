---
summary: Public repo prep. Harden the repo's settings, rules and CI, and add a contributing guide and a vision discussion, before the repo goes public.
updated: 2026-12-02
---

# Public repo prep

## Why

Once the repo is public, anyone can open a PR, run a workflow on a fork or read every file in the history. The owner wants the settings and CI hardened first, a contributing guide for newcomers, and a discussion that says what the project is for. The settings live in the repo as code, so a change gets reviewed like code and can be applied again.

## Why now

It's the first milestone because publishing to npm and the docs both assume a public repo: the package's `repository` link, provenance and the docs all point at it.

## Done when

The repo is public, the settings script reports nothing to change, the rulesets protect `main` and `v*` tags, CONTRIBUTING.md and SECURITY.md exist, and the vision discussion is posted and linked from the cortex.

## Log

- 2026-12-02: milestone planned with the owner; a session created [epic #9](https://github.com/alanbsmith/repo-cortex/issues/9) and its issues. Integration branch: `release/public-prep`.
