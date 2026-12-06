---
summary: The tooling from decision 0007, except that pnpm verify now runs Vale too, so a local pass covers the docs as well as the code.
status: accepted
decided-by: owner
date: 2026-12-05
updated: 2026-12-05
supersedes: "0007"
links: ["../../package.json", "../../.github/workflows/ci.yml", "../../scripts/vale.sh"]
---

# 0019: The repo's tooling, with Vale in verify

**Decision:** the repo uses:

- oxlint for linting and Prettier for formatting (`pnpm lint`, `pnpm format:check`)
- knip for unused files, exports and dependencies (`pnpm knip`)
- Vale for the prose in the docs, the skill and the cortex (`pnpm lint:docs`)
- Vitest for tests (`pnpm test`)
- husky and lint-staged for commit hooks, and commitlint with Conventional Commits for commit messages and PR titles
- GitHub Actions for CI, with zizmor-action auditing the workflows
- Issue templates for bugs, chores, features, spikes and epics, and Dependabot for actions and npm that waits 7 days before proposing a new version
- Astro on Netlify for a docs site, if and when there is one

`pnpm verify` runs the typecheck, oxlint, the Prettier check, knip, the tests, the cortex check and Vale. CI also runs checks it doesn't: the Node 24 runtime smoke test, zizmor, and the commit message, PR title and PR description checks.

**Why:** the owner expects `pnpm verify` to lint the docs: "Anytime we're updating docs, it's a good idea to run Vale." [Decision 0007](0007-the-repos-tooling.md) left Vale out of it, and after the Connectome milestone two Vale errors passed `verify` and were caught only by a review that ran `pnpm lint:docs`. Without the review, the Docs check would have failed in CI.

**Weighed:** keeping Vale out of `verify` and telling agents and contributors to run `pnpm lint:docs` as well when they change prose. That kept `pnpm install && pnpm verify` working in any fresh checkout, since Vale is a separate binary, not an npm package, but a second command is easy to forget, and it was forgotten. Skipping Vale with a warning when it isn't installed was also weighed: a fresh checkout would still pass, but the warning is easy to miss.

**Consequences:** `pnpm verify` needs the Vale binary installed, including in a cloud or agent session, which installs it before it can pass. `scripts/vale.sh` stops with an install hint when it's missing. The first run in a fresh checkout downloads the style packages, so it needs the network once. CI is unchanged: the Docs job already runs Vale.
