---
summary: The installed skill and the files init and snippet write name npx repo-cortex@<range>, the minor in 0.x and the major from 1.0, or the exact version for a prerelease.
status: proposed
decided-by: owner, on a recommendation
date: 2026-12-04
updated: 2026-12-04
links: ["../../src/pin.ts", "../../src/skill.ts", "0012-say-what-counts-as-a-breaking-change.md"]
---

# 0014: Pin the CLI range in the skill and the files init writes

**Decision:** when `repo-cortex skill` copies the skill, and when `init` and `snippet` render their templates, every `npx repo-cortex` command becomes `npx repo-cortex@<range>`, with the range taken from the version doing the writing. In 0.x the range is `0.<minor>` (0.1.4 gives `0.1`, which means `>=0.1.0 <0.2.0`). From 1.0 it is the major (1.4.2 gives `1`). A prerelease, such as `0.2.0-alpha.3`, is pinned exactly. The source files in `skills/` and `templates/` stay unpinned, so they work from a checkout.

**Why:** an installed skill and a cortex outlive the version that wrote them, and `npx repo-cortex` fetches the newest release, which may have different commands. The range follows [decision 0012](0012-say-what-counts-as-a-breaking-change.md): in 0.x a minor may break, so the range holds the minor; from 1.0 only a major does. `0.1` and `1` take no `^`, which some shells treat as special. A range doesn't match a prerelease, so a prerelease has to name itself.

**Weighed:** `^0.1.0`, which means the same but needs quoting in some shells. An exact version for every release, which would need `skill --force` after each patch to get a fix. An unpinned command, which breaks on the first breaking release.

**Consequences:** a patch release reaches an installed skill without a reinstall, and a breaking one doesn't. A prerelease pin stays on that exact version, so it gets no patches until the skill is reinstalled. To move to a newer range, run `repo-cortex skill --force` from the newer version. `init` skips files that exist, so an existing cortex keeps its old commands until they're edited by hand or `init --force` rewrites its files, which also discards their edits. After 1.0, if a minor can break a cortex, this needs a new decision.
