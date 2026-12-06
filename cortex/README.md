---
summary: Start here. What the cortex holds, where everything else lives, and how to keep it current.
updated: 2026-12-06
---

# The cortex

The cortex holds the **why** behind repo-cortex: why it's built this way, why the work is in this order, and what's still undecided. It's for a session that needs to plan or discuss the project, not change code. Read this page, then open only the files you need. Don't grep the repo first.

## Where things live

| You need                                        | Look in                                                                                                                                                       |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What we're building and how to use it           | [The package README](../README.md)                                                                                                                            |
| What it's for, its goals and non-goals          | [The vision discussion](https://github.com/alanbsmith/repo-cortex/discussions/26)                                                                             |
| What's planned, in progress or done             | The [Repo Cortex board](https://github.com/users/alanbsmith/projects/5) and the [issues](https://github.com/alanbsmith/repo-cortex/issues), read live (below) |
| How to set up, run the commands and submit work | [CONTRIBUTING.md](../CONTRIBUTING.md)                                                                                                                         |
| The module map and code conventions             | [AGENTS.md](../AGENTS.md)                                                                                                                                     |
| How to build a cortex in another repo           | [The build-cortex skill](../skills/build-cortex/SKILL.md)                                                                                                     |
| Why something is the way it is                  | [decisions/](decisions/) in this folder                                                                                                                       |
| What's undecided or deferred                    | [open-questions.md](open-questions.md)                                                                                                                        |
| Where things stand right now                    | [now.md](now.md)                                                                                                                                              |
| The project's own jargon                        | [glossary.md](glossary.md)                                                                                                                                    |
| Why a milestone exists and its lessons          | [milestones/](milestones/)                                                                                                                                    |

## Reading live status

The cortex never copies a status (open, closed, in progress, who's on it), so it can't go stale here. Read statuses where they live, with the GitHub CLI signed in as the repo owner:

```bash
gh project item-list 5 --owner alanbsmith --format json --limit 200   # the board
gh issue list --repo alanbsmith/repo-cortex --state open
gh api repos/alanbsmith/repo-cortex/milestones --jq '.[] | "\(.number) \(.title): \(.open_issues) open, \(.closed_issues) closed"'
gh pr list --repo alanbsmith/repo-cortex --state merged --limit 20
```

## Files

| File                                   | Holds                                                                                                       |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| [now.md](now.md)                       | The current focus and why it's the focus. Rewritten often, so check its `updated:` date before trusting it. |
| [open-questions.md](open-questions.md) | Undecided and deferred questions, each with what would reopen it.                                           |
| [decisions/](decisions/)               | One file per decision: what was chosen, what else was weighed, and why.                                     |
| [glossary.md](glossary.md)             | The project's jargon.                                                                                       |
| [milestones/](milestones/)             | One file per active milestone: why it exists, why now, what finishes it, lessons so far.                    |

To see every decision at once, read each one's summary and status instead of opening the files:

```bash
npx repo-cortex list   # or pnpm cortex list in a checkout
```

## Keeping it current

- **A decision's text is never edited.** Record a change of mind as a new decision with `supersedes:` (`npx repo-cortex decision "<title>" --supersedes <number>`). Only two things on an old decision may change: typo fixes, and its front matter, where it gets `status: superseded` and `superseded-by:`. The exception is a security exposure: remove anything that could be used against the repo, and add `redacted: "YYYY-MM-DD"` to the front matter.
- **Every other file is rewritten in place.** Update its `updated:` date. Git history is its record of changes.
- **Undecided goes in open-questions.md.** When a question is settled, write the decision and delete the entry.
- **Never invent a reason.** If nobody knows why something was chosen, the decision says so, or the question goes in open-questions.md.
- **At the end of a session**, update `now.md` if the focus moved, add a line to the milestone's log, and write any decision you made as `status: proposed`. Only the owner sets `accepted`.
- **Keep files short.** Link to the issue, PR or doc that has the detail instead of repeating it.
- **Check it.** `npx repo-cortex check` finds broken links, moved paths, missing front matter and a stale `now.md`.

### Front matter

Every file starts with `summary:` (one line, so a session can choose a file without opening it) and `updated:` (YYYY-MM-DD). A decision also has:

- `status:` `proposed`, `accepted`, `superseded` or `rejected`. A session that writes a decision leaves it `proposed`; the owner accepts or rejects it.
- `date:` the day it was decided.
- `decided-by:` `owner` when the owner chose and gave the reason, or `owner, on a recommendation` when the owner accepted another person's recommendation and reason.
- Where they apply: `supersedes:` and `superseded-by:`, quoted (`"0007"`) so the number keeps its zeros, and `links:`.
