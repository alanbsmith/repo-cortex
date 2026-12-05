---
summary: Once alphas exist, milestone work lands on prerelease/alpha, and main is merged forward into it, so each milestone can be installed as an alpha before it is stable.
links: ["../../.github/workflows/forward-merge.yml", "../../.github/workflows/release.yml", "../../CONTRIBUTING.md"]
status: proposed
decided-by: owner, on a recommendation
date: 2026-12-04
updated: 2026-12-04
---

# 0016: Later milestones land on prerelease/alpha

**Decision:** once alphas exist, a milestone's integration branch merges into `prerelease/alpha`, not straight into `main`, so each milestone can be installed as an alpha (`npx repo-cortex@alpha`) before it is stable. `main` is merged forward into `prerelease/alpha` on every push, with a merge commit, and `prerelease/alpha` is merged into `main` with a merge commit to make a stable release. The history of `prerelease/alpha` only grows: no deletion and no force pushes, for anyone, the forward-merge token included.

**Why:** an alpha's number is a commit count from the `X.Y.0` tag, so a rewrite could hand a published version to different code, and npm never lets a version be reused. Merging `main` forward keeps the alpha branch from falling behind a fix made on `main`.

**Weighed:** publishing alphas from the milestone branches themselves, which needs a release setup per branch and gives no single `alpha` line to install. Squash or rebase merges between `main` and the alpha branch, which make the branches diverge and the same change conflict again on every merge.

**Consequences:** the forward merge needs a `FORWARD_MERGE_TOKEN` secret in a `forward-merge` environment limited to `main`, and two rulesets on the branch, which the owner sets up by hand ([CONTRIBUTING.md](../../CONTRIBUTING.md#alpha-releases)). Between `main` and `prerelease/alpha`, merge commits only. A conflict stalls the forward merge: it waits as a pull request until a person resolves it, and `prerelease/alpha` doesn't get `main`'s newer changes meanwhile. Other work can still land on the branch.
