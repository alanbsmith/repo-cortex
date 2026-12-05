---
summary: How milestone files work. One file per active milestone; the tracker holds its issues.
updated: 2026-12-02
---

# Milestones

One file per milestone that's active or next. Each holds what the tracker can't: why the milestone exists, why it comes now, what finishes it, and lessons from its sessions. Its issues and their statuses stay in the tracker.

Every file has four sections: **Why**, **Why now**, **Done when**, and **Log**. The log is dated one-line entries, newest last, added at the end of each session. When a milestone closes, add a last log line, move anything still undecided to [open-questions.md](../open-questions.md), and delete the file once nothing links to it.

A milestone here has an epic issue (the `Epic:` template) that lists its issues in merge order. Each issue is one commit on a topic branch, merged by the parent session into the milestone's integration branch; the owner merges the one PR from that branch to `main`. A milestone stays at 10 to 15 issues; past that, it splits.
