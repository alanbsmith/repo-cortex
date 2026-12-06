---
summary: A workflow creates the release tag with the owner's token, after the owner approves the release-tag environment.
status: proposed
decided-by: owner
date: 2026-12-06
updated: 2026-12-06
links: ["0017-one-ruleset-on-prerelease-alpha.md", "../../CONTRIBUTING.md"]
---

# 0020: Create release tags from a workflow with the owner's token

**Decision:** The Release workflow creates the stable release tag. A run from `main` with a `version` checks the release, and with dry-run off a job in the `release-tag` environment creates the annotated tag `vX.Y.Z` through the API with `RELEASE_TOKEN`, a fine-grained token of the owner's (Contents read and write, this repository only) stored as a secret of that environment. `release-tag` allows only `main` and needs the owner's approval. It is separate from `release`, which the publish jobs use, so they can't read the tag token. The tag starts the existing `v*` tag-push run, which publishes with its own approval. Pushing a tag by hand still works. After a stable publish, the workflow starts the forward merge.

**Why:** tagging by hand leaves the order of steps to a person. On 0.2.0 the alpha release was approved before `v0.2.0` existed, so it published `0.2.0-alpha.22` after the stable version was ready. A workflow run does the steps in one order. A tag pushed with `GITHUB_TOKEN` starts no workflow, so the tag has to come from the owner's token for the tag-push run to start.

**Weighed:** publishing in the same run as the tag, which `GITHUB_TOKEN` would need since its tag push starts nothing. It made the run's publish path differ from a tag push's, and two approvals is acceptable. A ruleset bypass for the GitHub Actions integration was also unneeded: the token acts as the owner, whose admin role already bypasses the `v*` tag ruleset.

**Consequences:** the guard on a release tag moves from who can push a `v*` tag to who can approve the `release-tag` environment. `RELEASE_TOKEN` expires on 2027-12-06 and must be renewed. The `release` environment keeps its refs, `v*` and `prerelease/alpha`, and holds no tag token. The Tag job checks again, right before it creates the ref, that the commit is still on `main`, and the publish jobs check that the live tag still points at the commit they built, because approvals can wait. The token is read by one job only, which runs no repository code and never moves or deletes a tag. A new tag made by a run with a version takes two approvals, one for the tag in `release-tag` and one for the publish in `release`. A tag pushed by hand takes only the publish approval, and a rerun on a commit that already has the tag skips the Tag job.
