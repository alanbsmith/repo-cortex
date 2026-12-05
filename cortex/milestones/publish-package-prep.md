---
summary: Publish package prep. npm trusted publishing, a changelog, stable and alpha releases from CI, ending with 0.1.0 on npm.
updated: 2026-12-05
---

# Publish package prep

## Why

The skill and the README tell people to run `npx repo-cortex`, which only works once the package is on npm. The owner wants releases published by CI with npm trusted publishing and provenance, never from a laptop with a stored token, a changelog written from merged PRs, and a dry run to try it all first. Alpha releases are in the same milestone because they share the release workflow and its environment.

## Why now

It follows Public repo prep, because provenance and the package's links point at the public repo. Where the Canvas Kit trial fits is undecided ([open questions](../open-questions.md#when-does-the-canvas-kit-trial-happen)).

## Done when

0.1.0 is on npm with provenance, published by the release workflow; a dry run works from any branch; a push to `prerelease/alpha` publishes an alpha; and CONTRIBUTING.md says how to cut a release.

## Log

- 2026-12-02: milestone planned with the owner; a session created [epic #23](https://github.com/alanbsmith/repo-cortex/issues/23) and its issues. Integration branch: `release/publish-prep`. After it, milestone work lands on `prerelease/alpha`.
- 2026-12-04: work runs as one parent session that sends each issue to a Sonnet session and has a second model review it. Merged #11 (proposed [decision 0014](../decisions/0014-the-package-is-the-unscoped-repo-cortex.md), the unscoped name) and #10 (proposed [decision 0013](../decisions/0013-say-what-counts-as-a-breaking-change.md): a new or stricter check rule is minor, called out under `Check`). The review of #10 caught that `~0.x.0` and `^0.x.0` are the same range in npm.
- 2026-12-05: merged #12–#21 into `release/publish-prep`, each reviewed by a second model before merging. Merged `main` in (#30 brought its own decision 0012), so this milestone's decisions became 0013–0016, and the owner accepted all four. Reviews caught real bugs before merge: a packed-file list broken by a sibling branch, changelog and release-check parsers fooled by headings and fences, an alpha number that could repeat, and a forward-merge token any branch could read.
- 2026-12-05: the milestone PR (#29) merged to `main`, and #24 adds the `0.1.0` changelog entry. What's left: merge #24, then the dry run and the `v0.1.0` tag, with the rest of the owner's steps in [epic #23](https://github.com/alanbsmith/repo-cortex/issues/23).
- 2026-12-05: `0.1.0` is on npm under `latest`, published by the release workflow with provenance, and the GitHub release `v0.1.0` exists. The owner deprecated `0.1.0-bootstrap.0` and `0.0.0-stage` and removed the `bootstrap` dist-tag. One item is outstanding: the owner's `prerelease/alpha` setup, then the first alpha.
