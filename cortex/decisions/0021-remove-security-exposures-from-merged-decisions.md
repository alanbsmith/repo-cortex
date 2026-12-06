---
summary: A merged decision is edited in place to remove anything that could be used against the repo, and records the edit with a redacted date.
status: accepted
decided-by: owner
date: 2026-12-06
updated: 2026-12-06
links: ["../../skills/build-cortex/references/rules.md", "../../src/check.ts"]
---

# 0021: Remove security exposures from merged decisions

**Decision:** a decision's text is still never edited, with one exception. If a decision holds something that could be used against the repo, such as a credential detail or a gap in a protection, the exposure is removed from the decision in place, and `redacted: "YYYY-MM-DD"` is added to its front matter. `check` reports that edit as `(info)`, so `--strict` lets it through. A later edit with the same `redacted:` date still warns.

**Why:** in the owner's words: "If there's ever an exposure or risk, we should absolutely modify it." A new decision that supersedes the old one would leave the exposure in the current text of the old file.

**Weighed:** superseding the decision with a neutral one, which keeps every merged text unchanged but leaves the exposure readable in the repo.

**Consequences:** the history of why can now lose detail, but only for a security reason, and every such edit carries a date. Git history still holds the old text, so a redaction stops showing an exposure but doesn't erase it.
