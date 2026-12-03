---
summary: A decision is marked superseded only once its replacement is accepted. While the replacement is proposed the old one stands, so rejecting it changes nothing.
status: accepted
decided-by: owner, on a recommendation
date: 2026-12-02
updated: 2026-12-02
links: ["../../skills/build-cortex/references/rules.md", "../../src/decision.ts"]
---

# 0011: A proposed replacement doesn't retire the old decision

**Decision:** a new decision with `supersedes:` points at the old one from the start, but the old one's front matter changes (`status: superseded`, `superseded-by:`) only when the new one is accepted. `repo-cortex decision --supersedes` marks the old one only with `--status accepted`. `check` requires both directions once the new one is accepted, and errors if a rejected decision still retires the one it targeted.

**Why:** the review of 2026-12-02 found that marking the old decision at once meant a proposal could retire a decision the owner then kept: reject the proposal and the old one stayed superseded by nothing. Sessions propose and only the owner accepts, so a proposal shouldn't change what's in force.

**Weighed:** keeping the immediate mark and asking the owner to undo it on rejection. That puts a cleanup step on every rejection, and the check couldn't tell a forgotten cleanup from a real supersession.

**Consequences:** accepting a replacement is two edits, the new one's status and the old one's front matter. `check` names the second when it's missing.
