# repo-cortex

Give a repository a **cortex**: a small `cortex/` folder of plain Markdown that holds the why behind the project. It holds decisions and their reasons, open questions, why each milestone exists, and where things stand right now. A fresh agent session (or a new teammate) reads it on demand and starts planning without being re-briefed.

The code and the tracker say what and when. They rarely say why. The cortex is where the why goes, and it's kept honest by a few rules:

- **Reasons, never statuses.** Statuses live in the tracker. The cortex reads them live and never copies them, so it can't go stale that way.
- **One home per question.** The cortex's README maps each question a planning session asks to the one place that answers it.
- **Decisions are never edited.** A change of mind is a new decision that supersedes the old one, so the history of why stays trustworthy.
- **Never invent a reason.** If nobody knows why, the decision says so.

## What's in the package

- **The `repo-cortex` CLI** does what's the same in every repo: scaffold, check, start a decision, list summaries.
- **The `build-cortex` skill** does what's different in every repo: it surveys the repo, interviews the owner, writes the decisions and the map of where things live, wires the cortex into CLAUDE.md or AGENTS.md and CI, and tests it with a cold read.

## Quick start

With Claude Code (or another agent that reads skills), install the skill into the repo and ask for a cortex:

```bash
npx repo-cortex skill          # into .claude/skills/; --global for ~/.claude/skills/
```

> Build a cortex for this repo.

By hand:

```bash
npx repo-cortex init --public --milestones   # scaffold cortex/ with TODO(cortex) markers
npx repo-cortex snippet                      # the paragraph for CLAUDE.md or AGENTS.md
npx repo-cortex decision "Use pnpm over npm" --status accepted --decided-by owner
npx repo-cortex check                        # until it's clean; add it to CI
```

## What a cortex looks like

```text
cortex/
  README.md            start here: where everything lives, live-status commands, the rules
  now.md               the current focus and why it's the focus
  open-questions.md    undecided and deferred questions, each with what would reopen it
  glossary.md          the project's own jargon
  decisions/
    0001-keep-a-cortex.md
    0002-....md        one choice each: Decision, Why, Weighed, Consequences
  milestones/          optional: why each active milestone exists, and its log
  related-projects.md  optional: neighbors, and what's private
```

Every file starts with front matter: a one-line `summary:` so a session can choose a file without opening it, and an `updated:` date. Decisions add `status:` (`proposed`, `accepted`, `superseded`, `rejected`), `date:`, `decided-by:` and, where they apply, `supersedes:` and `superseded-by:`.

## Commands

| Command              | Does                                                                                                                                                  |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `init`               | Scaffold a cortex from the templates. Never overwrites without `--force`.                                                                             |
| `check`              | Check front matter, links, paths, the index, decisions and staleness. Exits 1 on errors; `--strict` on warnings too, except the ones marked `(info)`. |
| `decision "<title>"` | Start a decision with the next number. With `--supersedes <n> --status accepted` it also marks the old one superseded.                                |
| `list`               | Print every file's summary and each decision's status. `--decisions`, `--status <s>`, `--json`.                                                       |
| `snippet`            | Print the paragraph to add to CLAUDE.md or AGENTS.md.                                                                                                 |
| `skill`              | Install the `build-cortex` skill into `.claude/skills/` (or `~/.claude/skills/` with `--global`).                                                     |

Every command takes `--dir <folder>` (default: `$CORTEX_DIR`, else `cortex`) and `-C <repo>`.

### What `check` checks

Errors: missing `README.md`, `now.md`, `open-questions.md` or `decisions/`; missing or malformed front matter, including a date that isn't a real date; a link, anchor or backticked repo path in a living file that goes nowhere; a file the README doesn't link; a decision's bad file name, duplicate number, unknown status, or supersession that doesn't point both ways.

Warnings: a decision's text changed since `main`; a decision on `main` that was deleted or renamed; a `proposed` decision already on `main`; a new decision with no `decided-by:`; a decision without a numbered title, **Decision:** or **Why:**; an `updated:` date in the future; `now.md` more than 21 days older than the last commit; an open question with no "Reopen when"; a milestone file missing Why / Why now / Done when / Log; a leftover `TODO(cortex)`.

Some warnings are marked `(info)`, and `--strict` never fails on them, because the rules forbid the fix or the change may be fine: a stale link or path in a decision (its text never changes), a small edit to a merged decision (a typo fix is allowed), shape warnings on a merged decision, and a missing `origin/main` to compare with (in CI, check out with `fetch-depth: 0`).

Exit codes: 0 ok, 1 the check failed, 2 a usage error, 70 a bug in repo-cortex.

It checks shape and freshness, not truth. A repo with its own docs drift check should add the cortex to it for repo-specific checks such as commands and flags.

## Development

Node 26 and pnpm. `pnpm install`, then `pnpm verify` runs the typecheck, lint, format check, knip, tests and the cortex check. [CLAUDE.md](CLAUDE.md) has the layout and conventions, and [cortex/](cortex/README.md) has the reasons behind them.

## Security

Please report a vulnerability privately, not in a public issue. [SECURITY.md](SECURITY.md) says how.

## License

MIT
