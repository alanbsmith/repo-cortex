---
summary: The owner changes the repo's GitHub settings and rulesets directly in GitHub. No settings files or script are kept in the repo.
status: proposed
decided-by: owner
date: 2026-12-02
updated: 2026-12-02
---

# 0012: Change GitHub settings by hand

**Decision:** the repo's settings, labels and rulesets are changed directly in GitHub. [Issue #1](https://github.com/alanbsmith/repo-cortex/issues/1) lists the settings and [issue #2](https://github.com/alanbsmith/repo-cortex/issues/2) the rulesets.

**Why:** the owner would rather set up the repo settings than write a lot of code to manage them.

**Weighed:** JSON files of the settings, with a script that shows how the live repo differs and applies them. A session built it for settings and labels. It would have given reviewable changes and a way to spot drift, at the cost of several hundred lines to maintain for one repo. It wasn't merged.

**Consequences:** nothing in the repo records or checks the live settings. To see them, look in GitHub or use read-only `gh api` calls. A session changes a setting only with the owner's yes.
