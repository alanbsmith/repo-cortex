---
name: Bug report
about: Something isn't working the way the docs, the CLI or the skill say it should
title: 'fix: '
labels: bug
---

<!--
The title is a Conventional Commit, like `fix(check): Stop check crashing on an empty decisions folder`. commitlint.config.js lists the scopes; the types are the Conventional Commits ones (feat, fix, docs, chore, ci, refactor, test, perf).
-->

## What happened

<!-- A clear, short description of the bug. -->

## To reproduce

<!-- The exact commands, and the smallest cortex files that show it. -->

```bash

```

## Expected behavior

<!-- What you expected to happen. -->

## Actual behavior

<!-- What happened instead. Paste the full output or error. -->

```text

```

## Environment

- repo-cortex version (`npm ls repo-cortex`, or the commit):
- Node version (`node --version`):
- Operating system:

## Context

<!-- Anything else: when it started working or stopped, a suspected cause, related issues. -->

## Criteria

<!-- How we'll know it's fixed. A test that fails today and passes after is the best one. -->

- [ ] A test covers the bug
- [ ] `pnpm verify` passes
