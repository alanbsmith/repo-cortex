---
summary: prerelease/alpha has one ruleset, with no deletion, no force pushes, and pull requests with the same checks as main.
redacted: "2026-12-06"
status: accepted
decided-by: owner
date: 2026-12-05
updated: 2026-12-05
links: ["0016-later-milestones-land-on-prerelease-alpha.md", "../../CONTRIBUTING.md"]
---

# 0017: One ruleset on prerelease/alpha

**Decision:** `prerelease/alpha` has one ruleset. It blocks deletion and force pushes and requires a pull request with the same checks as `main`. The forward merge still pushes to it. This replaces the two rulesets [decision 0016](0016-later-milestones-land-on-prerelease-alpha.md) set up, where a second ruleset held the deletion and force-push rules on their own.

**Why:** the owner wants the same rules and setup across their open source packages, and the others use one ruleset. They haven't hit a rewritten prerelease branch in other projects. If it becomes a problem, it can be fixed later.

**Weighed:** keeping the second ruleset for the deletion and force-push rules. It costs nothing day to day, but it's a setup the other packages don't share.

**Consequences:** `prerelease/alpha` must never be rewritten or deleted. Alpha numbers count commits, so a rewrite makes a later alpha reuse a number. npm refuses it, and alpha releases fail until the count passes the last published number. Nothing wrong is published.
