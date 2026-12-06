---
summary: oxlint and Prettier, knip, Vale, Vitest, husky with lint-staged, commitlint, GitHub Actions with zizmor, issue templates and Dependabot. Astro and Netlify if a docs site comes.
status: superseded
decided-by: owner
date: 2026-12-02
updated: 2026-12-02
links: ["../../package.json", "../../.github/workflows/ci.yml"]
superseded-by: "0019"
---

# 0007: The repo's tooling

**Decision:** the repo uses:

- oxlint for linting and Prettier for formatting (`pnpm lint`, `pnpm format:check`)
- knip for unused files, exports and dependencies (`pnpm knip`)
- Vale for the prose in the docs, the skill and the cortex (`pnpm lint:docs`)
- Vitest for tests (`pnpm test`)
- husky and lint-staged for commit hooks, and commitlint with Conventional Commits for commit messages and PR titles
- GitHub Actions for CI, with zizmor-action auditing the workflows
- Issue templates for bugs, chores, features, spikes and epics, and Dependabot for actions and npm that waits 7 days before proposing a new version
- Astro on Netlify for a docs site, if and when there is one

`pnpm verify` runs every check but Vale.

**Why:** the owner's chosen toolset for the repos they maintain. Reason not recorded beyond that.

**Weighed:** nothing else was discussed.

**Consequences:** CI requires Typecheck, Lint, Test, Docs, Node 24 runtime and Workflow security on every PR, and Commit messages and PR title from `pr.yml`. A docs site isn't planned yet; see [open-questions.md](../open-questions.md#when-does-repo-cortex-need-a-docs-site).
