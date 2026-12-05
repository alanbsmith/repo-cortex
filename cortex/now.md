---
summary: Where repo-cortex stands and why the current focus is the focus.
updated: 2026-12-05
---

# Now

**Version:** 0.1.0 under `latest`, and 0.2.0 alphas under `alpha`, all on npm with provenance. The repo is public on GitHub, and its work is tracked on the [Repo Cortex board](https://github.com/users/alanbsmith/projects/5).

## Focus

Between milestones. Publish package prep is done ([epic #23](https://github.com/alanbsmith/repo-cortex/issues/23)): releases go out from CI with provenance, 0.1.0 is the stable release, and every push to `prerelease/alpha` publishes an alpha. From here, milestone work lands on `prerelease/alpha` ([decision 0016](decisions/0016-later-milestones-land-on-prerelease-alpha.md)).

## Next

The Documentation milestone, for someone building a first cortex and a team keeping one current. A docs site and a skill that tends a cortex may follow ([open questions](open-questions.md)).

## Why this order

The package and the docs both point at a public repo, so publishing comes after it. Docs come once the package can be installed as they'll say. Where the Canvas Kit trial fits is [still open](open-questions.md#when-does-the-canvas-kit-trial-happen): it was meant to come before publishing, so names and flags aren't locked in before a second repo tests them.

## Blocked or waiting

Nothing recorded. Check the board.
