# repo-cortex

A **cortex** is a small `cortex/` folder of plain Markdown in a repository that holds the why behind the project: decisions and their reasons, open questions, why each milestone exists, and where things stand now. A fresh agent session or a new teammate reads it on demand, when planning or asking why, and starts work without being re-briefed.

repo-cortex helps you build one. It's for repository maintainers, for new maintainers and contributors, and for any agent that reads skills.

**Status:** early. `0.1.0` is on npm. Until 1.0, a minor release can change a command or flag ([what counts as breaking](cortex/decisions/0013-say-what-counts-as-a-breaking-change.md)).

## Why a cortex

The code and the tracker say what and when. They rarely say why. The cortex is where the why goes, and it's kept honest by a few rules:

- **Reasons, never statuses.** Statuses live in the tracker. The cortex reads them live and never copies them, so it can't go stale that way.
- **One home per question.** The cortex's README maps each question a planning session asks to the one place that answers it.
- **Decisions are never edited.** A change of mind is a new decision that supersedes the old one, so the history of why stays trustworthy. The one exception is removing something that could be used against the repo, such as a credential detail: edit the decision and add a `redacted:` date.
- **Never invent a reason.** If nobody knows why, the decision says so.

## What's in the package

- **The `repo-cortex` CLI** does what's the same in every repo: scaffold, check, start a decision, list summaries.
- **The `build-cortex` skill** does what's different in every repo: it surveys the repo, interviews the owner, writes the decisions and the map of where things live, wires the cortex into CLAUDE.md or AGENTS.md and CI, and tests it with a cold read.

## Quick start

You need Node.js 24 or later. Run the commands from the root of the repo you want a cortex in.

### With an agent

With Claude Code, install the skill into your repo:

```bash
npx repo-cortex skill
```

The skill goes into `.claude/skills/`. Use `--global` to install it into `~/.claude/skills/` instead. For another agent that reads skills, copy the installed `build-cortex` folder to where it looks for them.

The installed skill calls `npx repo-cortex@0.2`, not bare `npx repo-cortex`, with the range of the version that installed it, so a later release with different commands can't break it. The commands in the files `init` writes and in the `snippet` paragraph are pinned the same way. To update an installed skill, run `npx repo-cortex@latest skill --force`. A prerelease pins its exact version.

Then start a session in your repo and ask:

> Build a cortex for this repo.

### By hand

```bash
npx repo-cortex init --public --milestones
npx repo-cortex snippet
npx repo-cortex decision "Use pnpm over npm" --status accepted --decided-by owner
npx repo-cortex check
```

1. `init` scaffolds `cortex/` with `TODO(cortex)` markers. Use `--private` for a private repo, and leave out `--milestones` if you don't work in milestones.
2. `snippet` prints the paragraph to add to your CLAUDE.md or AGENTS.md.
3. `decision` starts a decision. Replace the example title with a choice you made.
4. `check` warns about each marker until you fill it in. Run it again until it's clean, then add it to CI.

### From a clone

To run the latest source instead of the npm build, you need Node.js 26 and pnpm ([CONTRIBUTING.md](CONTRIBUTING.md#setup) has the details). Clone repo-cortex next to your repo, then run the same commands as `pnpm cortex <command>`, with `-C` pointing at your repo. Start in the folder that holds your repo:

```bash
git clone https://github.com/alanbsmith/repo-cortex
cd repo-cortex
pnpm install
pnpm cortex init -C ../your-repo --public --milestones
pnpm cortex check -C ../your-repo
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

Run each as `npx repo-cortex <command>`. `npx repo-cortex --help` lists every option.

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

Warnings: a decision's text changed since `main`; a decision on `main` that was deleted or renamed (both only for changes this branch made since it left `main`, so a branch that is merely behind passes, as long as git can find where it left `main`: in a shallow clone it may not, and every decision is compared with `main`); a `proposed` decision already on `main`; a new decision with no `decided-by:`; a decision without a numbered title, **Decision:** or **Why:**; an `updated:` date in the future; `now.md` more than 21 days older than the last commit; an open question with no "Reopen when"; a milestone file missing Why / Why now / Done when / Log, unless it sets `layout: free`; a leftover `TODO(cortex)`.

Some warnings are marked `(info)`, and `--strict` never fails on them, because the rules forbid the fix or the change may be fine: a stale link or path in a decision (its text never changes; a decision whose replacement was accepted isn't checked for them at all), a small edit to a merged decision (a typo fix is allowed), an edit to a merged decision that adds a later `redacted:` date and keeps its status (a reviewer confirms it only removes an exposure), shape warnings on a merged decision, and a missing `origin/main` to compare with (in CI, check out with `fetch-depth: 0`).

Exit codes: 0 ok, 1 the check failed, 2 a usage error, 70 a bug in repo-cortex.

It checks shape and freshness, not truth. A repo with its own docs drift check should add the cortex to it for repo-specific checks such as commands and flags.

## Project links

- **Vision:** [what we're building and why](https://github.com/alanbsmith/repo-cortex/discussions/26), a pinned discussion. Check a plan or a pull request against it.
- **Contributing:** [CONTRIBUTING.md](CONTRIBUTING.md) says how to set up, change and submit work, and how the project is run.
- **Reasons:** [cortex/](cortex/README.md) is this project's own cortex.
- **Security:** please report a vulnerability privately, not in a public issue. [SECURITY.md](SECURITY.md) says how.

## License

[MIT](LICENSE)
