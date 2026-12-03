---
summary: repo-cortex check covers the rules every cortex shares. Repo-specific checks (commands, flags, scripts) stay in each repo's own drift check. Anything stale in a decision is a warning.
status: accepted
decided-by: owner, on a recommendation
date: 2026-12-02
updated: 2026-12-02
---

# 0005: Check only what every cortex shares

**Decision:** `repo-cortex check` checks front matter, links and anchors, backticked repo paths, the README index, decision numbering and supersession, decision text changed since `main`, a `proposed` decision on `main`, a stale `now.md`, open questions without "Reopen when", milestone sections, and leftover `TODO(cortex)` markers. Errors exit 1; warnings don't, unless `--strict`. A repo's own surface (its CLI's commands and flags, its scripts) is checked by the repo's own drift check, if it has one.

**Why:** the rules in the skill's `references/rules.md` hold in any repo. A repo's commands can't be known from outside it. Decisions never change their text, so a path or link that has moved in one can't be fixed there and is only ever a warning.

**Weighed:** a plugin system for repo-specific checks. Not yet: one repo isn't enough to design an interface from.

**Consequences:** the skill tells a repo with its own drift check to add the cortex's living files to it.
