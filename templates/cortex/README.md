---
summary: Start here. What the cortex holds, where everything else lives, and how to keep it current.
updated: {{date}}
---

# The cortex

The cortex holds the **why** behind {{name}}: why it's built this way, why the work is in this order, and what's still undecided. It's for a session that needs to plan or discuss the project, not change code. Read this page, then open only the files you need. Don't grep the repo first.

## Where things live

<!-- TODO(cortex): One row per kind of question a planning session asks, pointing at the one place that answers it. Keep the rows that apply, delete the rest, and add the repo's own (a design doc, an RFC folder, a pinned discussion, a Slack channel's summary). Every row names exactly one home: if two places answer the same question, pick one and say so in a decision. -->

| You need                                 | Look in                                    |
| ---------------------------------------- | ------------------------------------------ |
| What we're building, goals and non-goals | TODO(cortex): the vision's one home        |
| What's planned, in progress or done      | TODO(cortex): the board or tracker, read live (below) |
<!-- if:hasAgentDoc -->
| How to change the code, commands, layout | [{{agentDoc}}]({{agentDocLink}})             |
<!-- endif:hasAgentDoc -->
<!-- if:noAgentDoc -->
| How to change the code, commands, layout | TODO(cortex): CLAUDE.md, AGENTS.md or CONTRIBUTING.md |
<!-- endif:noAgentDoc -->
| What shipped in each release             | TODO(cortex): the changelog or releases page |
| Why something is the way it is           | [decisions/](decisions/) in this folder; list them with `{{cli}} list --decisions{{dirFlag}}` |
| What's undecided or deferred             | [open-questions.md](open-questions.md)      |
| Where things stand right now             | [now.md](now.md)                            |
| The project's own jargon                 | [glossary.md](glossary.md)                  |
<!-- if:milestones -->
| Why a milestone exists and its lessons   | [milestones/](milestones/)                  |
<!-- endif:milestones -->
<!-- if:related -->
| Other projects, and what's private       | [related-projects.md](related-projects.md)  |
<!-- endif:related -->

## Reading live status

The cortex never copies a status (open, closed, in progress, who's on it), so it can't go stale here. Read statuses where they live.

<!-- if:github -->
```bash
gh issue list --repo {{repo}} --state open --limit 50
gh api repos/{{repo}}/milestones --jq '.[] | "\(.number) \(.title): \(.open_issues) open, \(.closed_issues) closed"'
gh pr list --repo {{repo}} --state merged --limit 20
<!-- if:project -->
gh project item-list {{project}} --owner {{owner}} --format json --limit 200
<!-- endif:project -->
```

<!-- endif:github -->
<!-- TODO(cortex): Replace or extend these with the commands that read this repo's real trackers (a project board, Jira, Linear), and run each one once to make sure it works as written. -->

## Files

| File                                       | Holds                                                                                                     |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| [now.md](now.md)                           | The current focus and why it's the focus. Rewritten often, so check its `updated:` date before trusting it. |
| [open-questions.md](open-questions.md)     | Undecided and deferred questions, each with what would reopen it.                                         |
| [decisions/](decisions/)                   | One file per decision: what was chosen, what else was weighed, and why.                                   |
| [glossary.md](glossary.md)                 | The project's jargon.                                                                                     |
<!-- if:milestones -->
| [milestones/](milestones/)                 | One file per active milestone: why it exists, why now, what finishes it, lessons so far.                  |
<!-- endif:milestones -->
<!-- if:related -->
| [related-projects.md](related-projects.md) | The projects around this one, which are private, and what's fine to say about each in public.             |
<!-- endif:related -->

To see every decision at once, read each one's summary and status instead of opening the files:

```bash
{{cli}} list{{dirFlag}}
```

## Keeping it current

- **A decision's text is never edited.** Record a change of mind as a new decision with `supersedes:` (`{{cli}} decision "<title>" --supersedes <number>{{dirFlag}}`). Only two things on an old decision may change: typo fixes, and its front matter, where it gets `status: superseded` and `superseded-by:` once the new decision is accepted. The exception is a security exposure: remove anything that could be used against the repo, and add `redacted: "YYYY-MM-DD"` to the front matter.
- **Every other file is rewritten in place.** Update its `updated:` date. Git history is its record of changes.
- **Undecided goes in open-questions.md.** When a question is settled, write the decision and delete the entry.
- **Never invent a reason.** If nobody knows why something was chosen, the decision says so, or the question goes in open-questions.md.
- **At the end of a session**, update `now.md` if the focus moved, add a line to the milestone's log, and write any decision you made as `status: proposed`. Only the owner sets `accepted`.
- **Keep files short.** Link to the issue, PR or doc that has the detail instead of repeating it.
<!-- if:public -->
- **This repo is public.** Write nothing here you wouldn't put in a PR description.<!-- if:related --> Check [related-projects.md](related-projects.md) before you describe another project.<!-- endif:related -->
<!-- endif:public -->
- **Check it.** `{{cli}} check{{dirFlag}}` finds broken links, moved paths, missing front matter and a stale `now.md`.

### Front matter

Every file starts with `summary:` (one line, so a session can choose a file without opening it) and `updated:` (YYYY-MM-DD). A decision also has:

- `status:` `proposed`, `accepted`, `superseded` or `rejected`. A session that writes a decision leaves it `proposed`; the owner accepts or rejects it.
- `date:` the day it was decided.
- `decided-by:` `owner` when the owner chose and gave the reason, or `owner, on a recommendation` when the owner accepted another person's recommendation and reason.
- Where they apply: `supersedes:` and `superseded-by:`, quoted (`"0007"`) so the number keeps its zeros, and `links:`.
