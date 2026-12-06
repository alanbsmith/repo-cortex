---
summary: Questions that are undecided or deliberately deferred, why, and what would reopen each.
updated: 2026-12-05
---

# Open questions

One entry per question. When one is settled, write a decision in [decisions/](decisions/) and delete the entry here. Each entry says why it's open and what would reopen it, so a session knows when to bring it up and when to leave it alone.

## Should the skill set up one agent instructions file?

- **Why it's open:** this repo keeps its instructions in `AGENTS.md` and imports them from `CLAUDE.md` ([decision 0012](decisions/0012-one-agent-instructions-file-agents-md.md)), and the owner wants the cortex to stay agent-agnostic. The skill adds the snippet to whichever file the other points to, or to both. `repo-cortex init` checks for `CLAUDE.md` first, so with a one-line `CLAUDE.md` it would name the wrong file. Nobody has decided whether the skill should suggest the pattern or only adapt to what a repo already has.
- **Reopen when:** the eval-kit cortex build ([eval-kit#75](https://github.com/alanbsmith/eval-kit/issues/75)) shows what the skill does with a repo's existing instructions, or any repo uses more than one agent.

## What does 1.0 mean?

- **Why it's open:** nothing in the cortex defines it. The Publish package prep milestone covers 0.1.0 only. [Decision 0013](decisions/0013-say-what-counts-as-a-breaking-change.md) says what 0.x promises and what counts as breaking, but not what must be true before 1.0. It also leaves open whether a new `check` error stays a minor change after 1.0, when a minor release is expected to be safe to take.
- **Reopen when:** the Connectome milestone closes. 0.1.0 is out, and the milestone shows which names and flags are settled.

## When do company repos join a connectome?

- **Why it's open:** the first connectome is personal, and the eval-kit cortex now serves the "try the skill on a second repo" purpose of the Canvas Kit trial ([Connectome milestone](https://github.com/alanbsmith/repo-cortex/issues/37)). Company repos add what it doesn't test: GitHub Enterprise, links that cross hosts, status that lives in Jira instead of GitHub, and decisions owned by a team instead of one owner. Canvas Kit is the likely test.
- **Reopen when:** the knowledge-base connectome passes its cold read and a third member has joined.

## Can one repo belong to several connectomes?

- **Why it's open:** each connectome could sit on a different side of a privacy line, and the rules in [decision 0018](decisions/0018-connect-cortexes-with-a-connectome.md) assume one.
- **Reopen when:** a repo needs a second connectome.

## Planned: CLI support for a connectome

- **Why it's open:** `init --connectome` and a `check` for members and backlinks are planned, not maybes. They wait for evidence, so the commands encode steps that were really done by hand ([decision 0005](decisions/0005-check-only-what-every-cortex-shares.md)).
- **Reopen when:** adding the third member shows which steps were repeated by hand.

## Planned: an MCP server for reading cortexes

- **Why it's open:** planned, not a maybe, and waiting on a trigger. If it ships as a second package, the packages move under the `@repo-cortex` scope, and `repo-cortex` stays as a wrapper ([decision 0014](decisions/0014-the-package-is-the-unscoped-repo-cortex.md)).
- **Reopen when:** a session needs a member it hasn't checked out, or reading cortexes over the network gets clumsy.

## Should there be a skill that tends a cortex?

- **Why it's open:** the owner likes the idea of a skill (or scheduled run) that reads recently merged PRs and issue threads for decisions the cortex doesn't have yet, a stale `now.md`, and open questions that have since been settled. The build-cortex skill's "Keeping it current" section does this by hand today. Nobody has seen yet whether drift is the main way a cortex fails.
- **Reopen when:** the eval-kit cortex build ([eval-kit#75](https://github.com/alanbsmith/eval-kit/issues/75)), or a month of use in this repo, shows what drifts.

## Should repo-specific checks plug into repo-cortex check?

- **Why it's open:** a repo's own drift check can cover its commands and flags, but many repos have none. [Decision 0005](decisions/0005-check-only-what-every-cortex-shares.md) keeps them apart for now.
- **Reopen when:** a second repo wants checks that `repo-cortex check` doesn't have.

## Should the skill ship as a Claude Code plugin?

- **Why it's open:** today `repo-cortex skill` copies it into `.claude/skills/`. A plugin would keep it updated, but adds a second way to install it.
- **Reopen when:** the package is published and a second person uses it.

## Should check run the README's live-status commands?

- **Why it's open:** the skill says to run each command once. A check that ran them would need network access and a signed-in `gh`, which CI may not have.
- **Reopen when:** a cortex's commands break without anyone noticing.

## When does repo-cortex need a docs site?

- **Why it's open:** the package README and the skill are the docs today. If a site comes, it's Astro on Netlify ([decision 0007](decisions/0007-the-repos-tooling.md)).
- **Reopen when:** the README outgrows a single page, or a second person adopts the tool and asks for a guide.
