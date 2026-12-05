# Contributing

This page is for changing repo-cortex itself. To use it, start with the [README](README.md).

## Setup

You need Node.js 26 (`.nvmrc` has the version) and [pnpm](https://pnpm.io/installation). `package.json` pins the pnpm version in `packageManager`. The published code runs on Node 24 or later ([decision 0010](cortex/decisions/0010-node-24-is-the-runtime-floor.md)), so don't use an API that only Node 26 has.

```bash
git clone https://github.com/alanbsmith/repo-cortex
cd repo-cortex
pnpm install
pnpm verify
```

`pnpm install` also installs the git hooks. Before a commit, lint-staged lints and formats the staged files. Then commitlint checks the commit message. `git commit --no-verify` skips both, but CI still checks the PR.

`pnpm verify` runs the typecheck, lint, format check, knip, tests and the cortex check. Run it before you commit. It doesn't run Vale, so also run `pnpm lint:docs` when you change the docs, the skill or the cortex (see [Writing style](#writing-style)).

Other commands you'll use:

```bash
pnpm format          # rewrite files with Prettier
pnpm test:watch      # rerun tests as you edit
pnpm cortex --help   # run the CLI from source
pnpm build           # compile src/ to dist/ (packing runs it too)
```

## Repository layout

| Path                   | Holds                                          |
| ---------------------- | ---------------------------------------------- |
| `bin/`, `src/`         | the CLI                                        |
| `templates/`           | what `init`, `decision` and `snippet` write    |
| `skills/build-cortex/` | the skill that ships in the package            |
| `test/`                | the Vitest tests                               |
| `cortex/`              | this project's own cortex                      |
| `scripts/`, `.vale/`   | the docs lint script and its rules             |
| `.github/`             | workflows, issue templates and the PR template |

[AGENTS.md](AGENTS.md#layout) has the module map and the code conventions.

## Checks that run on every PR

Two workflows run on every pull request. [ci.yml](.github/workflows/ci.yml) also runs on every push to `main`. [pr.yml](.github/workflows/pr.yml) checks the commits and title of the PR, and reruns when you edit the title. Each job is a separate status check.

| Check             | What it runs                                                      | Run it locally                                      |
| ----------------- | ----------------------------------------------------------------- | --------------------------------------------------- |
| Typecheck         | `pnpm typecheck`                                                  | `pnpm typecheck`                                    |
| Lint              | oxlint, the Prettier check and knip                               | `pnpm lint && pnpm format:check && pnpm knip`       |
| Test              | `pnpm test`                                                       | `pnpm test`                                         |
| Docs              | The cortex check, then Vale (errors fail, warnings don't)         | `pnpm check:cortex && pnpm lint:docs`               |
| Node 24 runtime   | Packs the package, installs it on Node 24 and runs it             | No single command; see below                        |
| Workflow security | [zizmor](https://docs.zizmor.sh) on the workflows (low and above) | `zizmor --min-severity low .`                       |
| Commit messages   | commitlint on each commit in the PR                               | `pnpm exec commitlint --from origin/main --to HEAD` |
| PR title          | commitlint on the title                                           | `echo "docs: Fix a typo" \| pnpm exec commitlint`   |

For Commit messages, use the base branch of your PR in place of `origin/main` if it's different. Install zizmor with `brew install zizmor` or as [its docs](https://docs.zizmor.sh/installation/) say. CI runs it through its GitHub Action, so your version and its findings can differ.

The Node 24 runtime check has no single local command. To try the main part of it, pack with Node 26:

```bash
try="$(mktemp -d)"
pnpm pack --pack-destination "$try"
```

Then, in the same shell, switch to Node 24 (for example with `nvm use 24`) and run the package in that folder:

```bash
cd "$try"
npm install ./*.tgz
npx repo-cortex init --private
npx repo-cortex check
```

The job in `ci.yml` has the full list of commands it runs.

## Issues

Open an issue from one of the templates in [.github/ISSUE_TEMPLATE/](.github/ISSUE_TEMPLATE/). Blank issues are off. Report a vulnerability privately instead, as [SECURITY.md](SECURITY.md) says.

| Template     | Use it for                                           | Title starts with       |
| ------------ | ---------------------------------------------------- | ----------------------- |
| Feature      | a new feature or an improvement                      | `feat:`                 |
| Bug report   | something that doesn't work the way it should        | `fix:`                  |
| Chore        | background work, such as CI, tooling or dependencies | `chore:` or a like type |
| Spike        | time-boxed research before a design                  | `Spike:`                |
| Epic Tracker | the tracker for one milestone                        | `Epic:`                 |

A feature, bug or chore title is a [Conventional Commit](#commits-and-pull-requests), so it can become the title of the PR later. Each template says what to fill in. A feature must name a problem that someone has now, not one they might have.

A spike never ships code. It ends in a written answer, a doc, follow-up issues or a decision not to proceed.

An epic's title is `Epic:` followed by the GitHub milestone's title, and it carries the `epic` label. There's one per milestone. It lists the milestone's issues in the order they merge and never ships code itself. [cortex/milestones/](cortex/milestones/README.md) says how a milestone runs and why each one exists.

## Commits and pull requests

Every commit message and PR title is a [Conventional Commit](https://www.conventionalcommits.org): `type(scope): Subject`. The subject starts with a capital letter and has no final period. The scope is optional.

```text
feat(check): Warn about a stale milestone log
fix(cli)!: Drop a flag
docs: Explain how to supersede a decision
```

The types are `build`, `chore`, `ci`, `docs`, `feat`, `fix`, `perf`, `refactor`, `revert`, `style` and `test`. A `!` after the type or scope marks a breaking change. The scopes are in [commitlint.config.js](commitlint.config.js):

| Scope       | Covers                            |
| ----------- | --------------------------------- |
| `cli`       | the command line and its commands |
| `check`     | `repo-cortex check`               |
| `templates` | what `init` and `decision` write  |
| `skill`     | `skills/build-cortex/`            |
| `cortex`    | this project's own `cortex/`      |
| `release`   | publishing                        |
| `deps`      | dependency updates                |

The [PR template](.github/pull_request_template.md) asks for:

- **Summary:** what changed and why, with `Fixes #123` for the issue it closes.
- **Breaking Changes:** only for a breaking change, which also needs the `!` in the title. Say what breaks and how to upgrade.
- **Checklist:** `pnpm verify` passes, the skill still matches the CLI, and any decision is in the cortex.

## The cortex

[cortex/](cortex/README.md) holds why the project is the way it is. Read its README before you plan a change.

Record a decision when you make a choice that will outlast your change, such as a new dependency or a different behavior that someone might later question:

```bash
pnpm cortex decision "Use pnpm over npm" --decided-by "Your Name"
```

Replace the title and name with your own, then fill in the new file. A decision from a contributor or an agent session stays `status: proposed`. Only the owner accepts or rejects one. The text of an accepted decision is never edited; a new decision supersedes it. The [cortex README](cortex/README.md#keeping-it-current) has the rest of the rules.

Run `pnpm check:cortex` after you edit the cortex.

## Writing style

Write messages and docs in plain American English, with short sentences.

[Vale](https://vale.sh) checks the Markdown in the docs, the skill and the cortex. Install it (`brew install vale`, or as [its docs](https://vale.sh/docs/install) say), then run:

```bash
pnpm lint:docs
```

The first run downloads the style packages, so it needs a network connection. Errors fail the check. Warnings and suggestions don't, but weigh them. British spelling is an error, from the [`Cortex.American`](.vale/styles/Cortex/American.yml) rule. Add a new project term to [accept.txt](.vale/styles/config/vocabularies/Cortex/accept.txt), which is case-sensitive.

## Repository settings

The owner changes settings and rulesets directly in GitHub. The repo keeps no settings files or scripts for them. The settings limit what workflows can do and keep dependencies watched. For example, actions must be pinned to a full commit SHA, and the workflow token is read-only by default. Only GitHub's own actions and a short list of others can run, and workflows on a fork's PR from an external contributor wait for approval. Secret scanning with push protection and private vulnerability reporting are on ([issue #1](https://github.com/alanbsmith/repo-cortex/issues/1) lists the settings).

For rulesets, the owner sets these up in GitHub ([issue #2](https://github.com/alanbsmith/repo-cortex/issues/2)):

- `main` takes changes only through a pull request that passes all the [checks above](#checks-that-run-on-every-pr). It can't be force-pushed or deleted.
- Version tags (`v*`) are restricted to the owner.

If you rename a CI job, tell the owner. A required check with the old name blocks every merge.

## Releases

There's no release yet. npm has only a bootstrap build, `0.1.0-bootstrap.0`, published by hand; see the [Publish package prep milestone](https://github.com/alanbsmith/repo-cortex/milestone/2).
