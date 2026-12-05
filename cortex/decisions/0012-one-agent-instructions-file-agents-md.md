---
summary: The agent instructions live in AGENTS.md. CLAUDE.md only imports it, so every agent reads the same file.
status: proposed
decided-by: owner, on a recommendation
date: 2026-12-04
updated: 2026-12-04
links: ["../../AGENTS.md", "../../CLAUDE.md"]
---

# 0012: One agent instructions file, AGENTS.md

**Decision:** The repo's agent instructions live in `AGENTS.md`. `CLAUDE.md` holds one line of explanation and `@AGENTS.md`, which Claude Code reads as an import.

**Why:** The repo now runs agents from more than one vendor. Claude sessions read `CLAUDE.md`, and Codex sessions read `AGENTS.md`. A copy of `CLAUDE.md` appeared as `AGENTS.md`, outside git, holding the text from the initial commit, so Codex sessions read stale instructions without anyone noticing. In the owner's words, the cortex "should be agent-agnostic. That aligns with the vision of it adapting to a repository." `AGENTS.md` is the file most agents read, so it's the one that holds the text.

**Weighed:** Keeping two full copies, which drift, as the stale copy showed. A symlink from `CLAUDE.md` to `AGENTS.md`, which works but is easy to break on Windows and in tools that copy files. Keeping `CLAUDE.md` as the source and importing it into `AGENTS.md`, which isn't possible, since other agents don't follow Claude Code's imports.

**Consequences:** Edit `AGENTS.md`, never `CLAUDE.md`. Links to the module map point at `AGENTS.md`, and Vale lints it in place of `CLAUDE.md`. Whether the skill and `repo-cortex init` should set up the same pattern in other repos is [an open question](../open-questions.md#should-the-skill-set-up-one-agent-instructions-file).
