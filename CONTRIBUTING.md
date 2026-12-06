# Contributing

This page is for changing repo-cortex itself. To use it, start with the [README](README.md).

## Setup

You need Node.js 26 (`.nvmrc` has the version), [pnpm](https://pnpm.io/installation) and [Vale](https://vale.sh/docs/install) (`brew install vale` on macOS). `package.json` pins the pnpm version in `packageManager`. Vale isn't an npm package, so `pnpm install` doesn't add it, and `pnpm verify` fails without it. The published code runs on Node 24 or later ([decision 0010](cortex/decisions/0010-node-24-is-the-runtime-floor.md)), so don't use an API that only Node 26 has.

```bash
git clone https://github.com/alanbsmith/repo-cortex
cd repo-cortex
pnpm install
pnpm verify
```

`pnpm install` also installs the git hooks. Before a commit, lint-staged lints and formats the staged files. Then commitlint checks the commit message. `git commit --no-verify` skips both, but CI still checks the PR.

`pnpm verify` runs the typecheck, lint, format check, knip, tests, the cortex check and Vale ([decision 0019](cortex/decisions/0019-the-repos-tooling-with-vale-in-verify.md)). Run it before you commit.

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

Two workflows run on every pull request. [ci.yml](.github/workflows/ci.yml) also runs on every push to `main`. [pr.yml](.github/workflows/pr.yml) checks the commits, title and description of the PR, and reruns when you edit the title or description. Each job is a separate status check.

| Check             | What it runs                                                       | Run it locally                                      |
| ----------------- | ------------------------------------------------------------------ | --------------------------------------------------- |
| Typecheck         | `pnpm typecheck`                                                   | `pnpm typecheck`                                    |
| Lint              | oxlint, the Prettier check and knip                                | `pnpm lint && pnpm format:check && pnpm knip`       |
| Test              | `pnpm test`                                                        | `pnpm test`                                         |
| Docs              | The cortex check, then Vale (errors fail, warnings don't)          | `pnpm check:cortex && pnpm lint:docs`               |
| Node 24 runtime   | Packs the package, installs it on Node 24 and runs it              | No single command; see below                        |
| Workflow security | [zizmor](https://docs.zizmor.sh) on the workflows (low and above)  | `zizmor --min-severity low .`                       |
| Commit messages   | commitlint on each commit in the PR                                | `pnpm exec commitlint --from origin/main --to HEAD` |
| PR title          | commitlint on the title                                            | `echo "docs: Fix a typo" \| pnpm exec commitlint`   |
| PR description    | The release category, notes and breaking changes (`scripts/pr.ts`) | `pnpm test` runs its tests; see below               |

For PR description, the job reads the event payload, so it has no local command beyond its tests. To try it on a real PR, save the event as `{"pull_request": {"title": ..., "body": ..., "user": {"login": ...}}}` (`gh pr view <n> --json title,body,author` has the pieces) and run `GITHUB_EVENT_PATH=event.json node scripts/pr.ts check`.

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

Milestone work merges into `prerelease/alpha`, not the default branch. GitHub acts on closing keywords (`Closes #12`) only in a pull request into the default branch, so after a milestone's pull request merges, close its issues, its epic and its GitHub milestone by hand.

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

- **Summary:** what changed and why, with `Fixes #123` for the issue it closes. Into `prerelease/alpha`, that line links the issue but doesn't close it ([above](#issues)).
- **Release Category:** the changelog heading, one of `CLI`, `Check`, `Templates`, `Skill`, `Documentation` or `Infrastructure` (case doesn't matter).
- **Release Notes:** what users should know, for the changelog. `feat`, `fix` and `perf` PRs and breaking changes need real notes; other PRs may write `None`. A Check PR that can fail a cortex that passed says what newly fails. The job can't tell which PRs those are, so a reviewer checks this.
- **Breaking Changes:** only for a breaking change, which also needs the `!` in the title. Say what breaks and how to upgrade. The PR description check fails if only one of the two is there. Dependabot and other bot PRs skip the check. The check runs the copy of `.github/workflows/pr.yml` and `scripts/pr.ts`, from the pull request branch, so it can't vouch for a PR that changes them: those PRs need the owner's review of that change before they merge.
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

[Vale](https://vale.sh) checks the Markdown in the docs, the skill and the cortex. Install it (`brew install vale`, or as [its docs](https://vale.sh/docs/install) say). `pnpm verify` runs it, or run it on its own:

```bash
pnpm lint:docs
```

The first run downloads the style packages, so it needs a network connection. Errors fail the check. Warnings and suggestions don't, but weigh them. British spelling is an error, from the [`Cortex.American`](.vale/styles/Cortex/American.yml) rule. Add a new project term to [accept.txt](.vale/styles/config/vocabularies/Cortex/accept.txt), which is case-sensitive.

## Repository settings

The owner changes settings and rulesets directly in GitHub. The repo keeps no settings files or scripts for them. The settings limit what workflows can do and keep dependencies watched. For example, actions must be pinned to a full commit SHA, and the workflow token is read-only by default. Only GitHub's own actions and a short list of others can run, and workflows on a fork's PR from an external contributor wait for approval. Secret scanning with push protection and private vulnerability reporting are on ([issue #1](https://github.com/alanbsmith/repo-cortex/issues/1) lists the settings).

For rulesets, the owner sets these up in GitHub ([issue #2](https://github.com/alanbsmith/repo-cortex/issues/2)):

- `main` takes changes only through a pull request that passes all the [checks above](#checks-that-run-on-every-pr). It can't be force-pushed or deleted. The `PR description` check isn't on the live ruleset yet: the owner adds it once it has run, because GitHub offers a check to require only after it has reported on some commit.
- Version tags (`v*`) are restricted to the owner.
- `prerelease/alpha` takes changes through a pull request that passes the same checks as `main`, and can't be force-pushed or deleted. The forward-merge token may bypass its ruleset. See [Keeping `prerelease/alpha` up to date](#keeping-prerelease-alpha-up-to-date).

If you rename a CI job, tell the owner. A required check with the old name blocks every merge.

## Releases

A release is a version tag. Running Release with a version creates `vX.Y.Z` on `main`, and pushing `vX.Y.Z` runs [release.yml](.github/workflows/release.yml), which publishes the package to npm with provenance and creates the GitHub release. No npm token is stored anywhere: npm trusts the workflow itself ([trusted publishing](https://docs.npmjs.com/trusted-publishers)). The sections below say what the versions mean, how to cut a release and try one first, and how npm was set up.

### The changelog

[CHANGELOG.md](CHANGELOG.md) lists each release, newest first. Its entries are written from the PRs merged since the last release, so nobody writes them from memory. The `## Release Category` of each PR picks the heading it goes under (`CLI`, `Check`, `Templates`, `Skill`, `Documentation` or `Infrastructure`) and its `## Release Notes` become the text under its line. Dependabot PRs and PRs scoped `deps` go under `Dependencies`, and a PR with no category under `Other`. Either a `!` in the title or a filled `## Breaking Changes` section also lists a PR first under `Breaking changes`. A change that can fail a cortex that passed goes under `Check`, with the release notes naming what newly fails.

```bash
node scripts/changelog.ts                          # print the entry for the next release
node scripts/changelog.ts --write                  # put it into CHANGELOG.md
node scripts/changelog.ts --from <ref> --to <ref>  # use another range
node scripts/changelog.ts --date 2030-01-31        # use another date (default: today, local time)
```

It needs the GitHub CLI (`gh`), signed in or with `GH_TOKEN` set. It finds the PRs by asking GitHub about every commit from the last stable `v*` tag to `--to` (`HEAD` by default), keeps the merged ones once each, and leaves out an umbrella PR, such as an integration branch into `main`, when another PR was merged into its branch. With `--write`, the entry for `package.json`'s version fills an `(unreleased)` heading or goes above the newest entry. Only a heading that is exactly `### X.Y.Z (unreleased)` is replaced; an entry that already has a date is never overwritten. Before the first `v*` tag there's nothing to generate from, so write the first entry by hand. Read the generated entry, fix it, and commit it in the release PR.

### What the versions mean

The version follows [Semantic Versioning](https://semver.org). The public surface is what a script, a CI job or a cortex can depend on. [Decision 0013](cortex/decisions/0013-say-what-counts-as-a-breaking-change.md) has the reasons.

A change is **breaking** when something that worked can stop working with no edit:

- A command or flag is removed or renamed, its default changes, its meaning changes, or input it accepted is now a usage error.
- An exit code (`0` ok, `1` the check failed, `2` a usage error, `70` a bug) changes its meaning, or a command exits nonzero where it exited `0`. A check-rule change, as classed below, doesn't count here.
- A field in the `--json` output of `check` or `list` is removed, renamed or changes type, or a `kind` value is removed. A script reads these by name.
- `init` or `decision` renames or removes a file, a front matter key or a heading that `check` or the skill needs, because the check then fails on a cortex that was fine.
- `snippet` drops or changes a command or path that a repo's agent instructions rely on. A repo pastes the paragraph once, so this breaks it without touching a file, key or heading.
- The front matter reader reads a valid, existing file differently or stops reading something it read, or `check` requires a new key or structure.
- The CLI behavior that the installed `build-cortex` skill's commands invoke changes. Updating the package can't change an installed copy of the skill, so the CLI is what it depends on.
- `engines.node` goes up, whatever the reason.

These are **minor**: a new command, flag, `--json` field or `kind` value; a new file or section in what `init` writes; an optional front matter key; steps added to the skill; a lower Node floor; and any change to the check's rules that can fail a cortex that passed. That means a new rule, a stricter rule, a warning that becomes an error, or a missed problem now caught.

These are **patches**: a bug fix, a false positive fixed, a parsing fix when every supported file still reads the same, and reworded help, messages, templates, snippet or skill text. The wording of a `message` and the line numbers in the output aren't part of the surface.

A rule change is minor, not breaking, even though it can turn a green CI run red. `check` only covers what every cortex shares ([decision 0005](cortex/decisions/0005-check-only-what-every-cortex-shares.md)), and flagging each new rule as breaking would bury the changes that break a script. In return, every change that can make a passing CI fail goes under `Check` in the changelog and in the release notes. Ordinary warnings fail only under `--strict`, and `(info)` warnings never fail. An ordinary warning that is new or stricter matters only to a repo that runs `--strict`.

In npm, `^0.2.0`, `~0.2.0` and `0.2` all mean `>=0.2.0 <0.3.0`. While the version is 0.x, that range already holds back a minor's new rules, and a patch never adds one.

**What 0.x promises:** a patch release never changes the surface, so it's safe to take. A minor release may break it. Each break is marked with `!` in the PR title, named under Breaking Changes in the PR and listed in the changelog. A prerelease may change anything before its stable release. What 1.0 needs is still open; see [cortex/open-questions.md](cortex/open-questions.md#what-does-10-mean).

### Cutting a release

1. Set `version` in `package.json` to the new version.
2. Add the version's entry to `CHANGELOG.md` with `node scripts/changelog.ts --write` (see [The changelog](#the-changelog)), and edit it. The first entry, `0.1.0`, is written by hand.
3. Run `node scripts/release.ts check vX.Y.Z`. It fails unless the version, the tag and a dated changelog entry agree.
4. Merge the change to `main` through a pull request.
5. Run the Release workflow with the version and dry-run off. In GitHub, open Actions > Release > Run workflow, choose the `main` branch, enter the version and clear `dry-run`. A run with a version must run from `main`, dry run or not. Leave `ref` as `main`, which means the commit the run started on, so a rerun never picks up a newer tip. To release an earlier commit, such as the merge commit of the release PR when other changes merged after it, give its full 40-character SHA (in any case) of a commit, or the name of a branch on origin, which Verify fetches as it is now. A tag, a tag's object ID or a short SHA is refused. To create a new tag, use a commit whose workflows match `main`, usually the tip of `main`. The tag job checks again after approval. Verify resolves `ref` once and then, in the workflow's own checkout and without running anything from the target, checks that the commit is on `main` (a ref that isn't fails a dry run too), that the tag doesn't exist or already points at that commit (a rerun, which skips the Tag job and its approval). The workflows check below runs every time, dry run or not, and for a tag that exists, and that `release.yml` at that commit is the same as the one running (otherwise the tag would run an older publisher, so tag a newer commit). It then reads `package.json` and `CHANGELOG.md` from the commit as data and checks that `package.json` has that version and that `release.ts check vX.Y.Z` passes.
6. Approve the **Tag the release** job in the `release-tag` environment. It checks once more that the commit is still on `main`, then creates the annotated tag `vX.Y.Z` on that commit with `RELEASE_TOKEN`, through the API. It never moves or deletes a tag. A run with a version runs no CI, pack or publish itself.
7. The tag starts the tag-push run below. Approve its **Publish to npm** job in the `release` environment.

To start the same run from a terminal instead, use `gh workflow run release.yml --ref main -f version=X.Y.Z -f dry-run=false`.

With dry-run on, a run with a version stops after Verify, and nothing is created. To try the whole pipeline first, do a [dry run](#dry-run-step-by-step) on the branch of the release PR.

**Fallback: tag by hand.** If the workflow can't tag, for example because `RELEASE_TOKEN` has expired, push the tag yourself. The run it starts is the same, and its publish approval is the only one. Tag an explicit commit, the merge commit of the release PR, and push the full ref:

```bash
git fetch origin main
git tag -a vX.Y.Z -m vX.Y.Z <sha>
git push origin refs/tags/vX.Y.Z
```

A tag release is always a stable version, and `release.ts check` rejects a prerelease tag. Alphas are published from a branch instead (see [Alpha releases](#alpha-releases)).

The tag, however it was made, runs the Release workflow. It works in this order:

1. **Verify** refuses the run unless the tag's commit is on `main`, fetched as `refs/heads/main` so a tag called `main` can't stand in, and `release.ts check` passes.
2. **CI** runs the same checks as a pull request on that commit.
3. **Pack** stops if its checkout isn't the commit Verify checked, builds the tarball once and writes the release notes from the changelog. It uploads both as an artifact named `tarballs-<run id>-<attempt>`, and later jobs read that name from Pack's output. Artifacts are kept for 7 days. After they expire, use **Re-run all jobs**, not just the failed ones.
4. **Publish to npm** waits for the `release` environment, then publishes that tarball with provenance. Right before the publish it checks that the live tag, peeled to its commit, still points at the commit that was built, and fails if it moved. A 404 from the registry means the version isn't published; any other lookup failure fails the job. If the version is already on npm, it skips the step, so a rerun is safe. An alpha is refused when the `alpha` or `latest` dist-tag is already at a newer version, and a stable release is refused when `latest` is at a higher version, even a deprecated one, so a rerun can't move either tag backward. The versions and dist-tags come straight from the registry's metadata, because `npm view` prints nothing for a tag it can't read. A 404 means nothing is published yet, so no guard applies, and a version or tag that isn't `X.Y.Z` or `X.Y.Z-alpha.N` fails the job.
5. **GitHub release** creates the release from the same tarball and notes, after checking the live tag once more right before `gh release create`. It stops if a release exists and isn't a draft. It fails on a draft left by an interrupted run: delete the draft and rerun the job.
6. **Start the forward merge** runs, only once a release that isn't a draft exists, `gh workflow run forward-merge.yml --ref main` with `GITHUB_TOKEN` (`actions: write`, on that job only). A dispatch made with `GITHUB_TOKEN` does start a workflow. It covers a tag pushed by hand too, so the tag reaches `prerelease/alpha` with no step from you.

If a job fails, fix the cause and rerun the failed jobs. Don't move the tag after a publish.

### Alpha releases

Every push to the `prerelease/alpha` branch publishes an alpha, so a milestone can be tried (`npx repo-cortex@alpha`) before it is stable. It is the same Release workflow, with no tag and no GitHub release:

- **Version.** `node scripts/release.ts alpha-version` prints it without writing anything: the next minor after the newest stable tag, then `-alpha.N`, where `N` counts the commits since the `X.Y.0` tag of the newest stable tag's minor. The newest stable tag is the highest one reachable from the branch. With `v0.1.0` as that tag, a branch with no commits since it gives `0.2.0-alpha.0`, then `0.2.0-alpha.1`, and so on. It needs the full history, so it fails in a shallow clone. It also fails, instead of repeating a version, when the newest stable tag's `X.Y.0` tag is missing or isn't an ancestor of `HEAD`. It fails too when there is no stable tag yet, so the first alpha can only come after `v0.1.0`.
- **No changelog entry, no tag.** Verify skips the changelog check and the commit-on-`main` check. Pack applies the version to its checkout with `release.ts set-version`, runs the packaging tests against it (`test/package.test.ts`) and packs. The change is never committed, so `package.json` on the branch keeps its stable version.
- **The `alpha` dist-tag.** Publish passes `--tag alpha` for every `-alpha.` version, so an alpha never becomes `latest`. It keeps `--provenance`, and skips a version that is already on npm.
- **No GitHub release.** The GitHub release job is skipped. Nothing is tagged, because a tag on the branch would be mistaken for a stable release.
- **Approval.** An alpha uses the same `release` environment as a stable release, so the owner approves each alpha publish unless they decide otherwise (see [The `release` environment](#the-release-environment)).

A rerun of an older alpha is refused when the `alpha` tag already points at a newer version, so it can't move the tag backward.

Never rewrite the branch (no force push, no history rewrite). A rewrite changes the commit count, so it can give a published alpha number to different code, and npm never lets a version be reused. Merge into it instead.

To try the workflow without publishing, run it by hand on the branch with `dry-run` on. A real run by hand is allowed from a `v*` tag or the `prerelease/alpha` branch only. A push to any other branch doesn't start the workflow.

To make a stable release from the branch, merge it into `main` with a merge commit, not a squash, so `main` keeps the branch's history. The pull request comes from a throwaway branch at the same commit, `merge/prerelease-alpha-into-main`, never from `prerelease/alpha` itself. GitHub deletes a pull request's head branch when it merges, and the owner's bypass of the ruleset lets that deletion through.

In GitHub, open Actions > Release from alpha > Run workflow, and choose `main`. [release-from-alpha.yml](.github/workflows/release-from-alpha.yml) runs in the `forward-merge` environment with its token, so the pull request's checks run. It does nothing if a release pull request is already open or `prerelease/alpha` has no changes `main` lacks. Otherwise it creates the branch at the commit `prerelease/alpha` is on now and opens the pull request into `main`. It fails if the branch already exists without an open pull request, so a second run can't move the head of one that's open. A branch left from an earlier run, because its pull request was closed without merging, stops the next run at that step. If no open pull request uses it, delete it in GitHub and run the workflow again. The workflow is the same in the other kits, so a change to it goes to all three.

**Fallback.** To open the pull request from a terminal, run the commands below. They create the same branch and fail on a leftover one in the same way, so delete it first if no open pull request uses it:

```bash
sha=$(gh api repos/alanbsmith/repo-cortex/git/ref/heads/prerelease/alpha --jq .object.sha) &&
  gh api repos/alanbsmith/repo-cortex/git/refs -f ref=refs/heads/merge/prerelease-alpha-into-main -f sha="$sha" &&
  gh pr create --repo alanbsmith/repo-cortex --base main --head merge/prerelease-alpha-into-main
```

The changelog script leaves that pull request out and lists the pull requests merged into `prerelease/alpha` instead. Then write the changelog entry, merge that to `main` and cut the release as in [Cutting a release](#cutting-a-release).

The first alpha needs the branch, the forward merge and the rulesets, which the owner sets up by hand ([below](#keeping-prerelease-alpha-up-to-date)). It also needs the `prerelease/alpha` allowed ref in [The `release` environment](#the-release-environment), and `v0.1.0` published. The alpha version can't be computed before then, so a push to the branch fails in Verify until `v0.1.0` exists.

### Keeping `prerelease/alpha` up to date

[forward-merge.yml](.github/workflows/forward-merge.yml) merges `main` into `prerelease/alpha` on every push to `main`, and when run by hand from `main` (Actions > Forward merge > Run workflow). Milestone work lands on `prerelease/alpha`, and each stable release comes from it ([decision 0016](cortex/decisions/0016-later-milestones-land-on-prerelease-alpha.md)). The workflow:

- stops if the branch already has `main`'s commit.
- stops if `prerelease/alpha` is an ancestor of `main` and the two have the same files. That is the state after a release from the branch is merged into `main`. A merge would add a commit with no changes, and the commit would publish an alpha identical to the last one. It merges anyway when `main` has a stable `v*` tag that the branch can't reach yet, because an alpha's version counts from the newest stable tag it can reach.
- otherwise merges `main` with a merge commit made by `github-actions[bot]` and pushes it. If the push is rejected because the branch moved, it merges again and retries, up to three times. Any other merge or push failure fails the run.
- on a conflict, pushes `main`'s commit to `forward-merge/main-<sha7>` (a normal push, never forced) and opens one pull request into `prerelease/alpha`. If that branch is already there with `main`'s commit, it reuses it, and any other branch of that name fails the run. While such a pull request is open, a later conflict only comments on it. The conflict stalls the forward merge only: other pull requests can still merge into the branch.

The push to `main` that made a release runs before the tag exists, so the tag would reach the branch only on the next run. The Release workflow starts the forward merge itself after the GitHub release job, so there's nothing to run by hand. If that job fails, run the workflow by hand (Actions > Forward merge > Run workflow, from `main`, or `gh workflow run forward-merge.yml --ref main`).

Use merge commits, never squash or rebase, for everything between `main` and `prerelease/alpha`, in both directions. A squash or rebase gives the same change a new commit, so the next merge conflicts on it again.

**Resolve a conflict pull request** in the web editor ("Resolve conflicts" on the pull request), or locally:

```bash
git fetch origin
git switch forward-merge/main-<sha7>
git merge origin/prerelease/alpha
# fix the conflicts, then git add the files and git commit
git push
```

Then merge the pull request with **Create a merge commit**. Its checks run like any pull request's. When `main` has moved on since, run the Forward merge workflow by hand to bring in the rest.

#### Setup

The owner does this once, in this order. The workflow can't run before steps 1 and 2. Nothing here is done by a script, in line with [Repository settings](#repository-settings).

1. **Create the `forward-merge` environment.** The job that holds the token runs in this environment, and only `main` may deploy to it. Without that limit, anyone who can push a branch could change the workflow there, run it, and read the token. It has no required reviewer, so merges and Release from alpha stay automatic. In GitHub, open Settings > Environments > New environment, name it `forward-merge` and save. Under **Deployment branches and tags**, choose **Selected branches and tags**, then Add deployment branch or tag rule, set the type to **Branch**, enter `main` and save. Or run:

   ```bash
   echo '{"deployment_branch_policy": {"protected_branches": false, "custom_branch_policies": true}}' | gh api --method PUT repos/alanbsmith/repo-cortex/environments/forward-merge --input -
   gh api --method POST repos/alanbsmith/repo-cortex/environments/forward-merge/deployment-branch-policies -f name=main -f type=branch
   ```

   Check the result, which only reads. It should print exactly one line, `branch	main`:

   ```bash
   gh api repos/alanbsmith/repo-cortex/environments/forward-merge/deployment-branch-policies --paginate --jq '.branch_policies[] | "\(.type)\t\(.name)"'
   ```

   GitHub creates a missing environment with no limits the first time a workflow names it, so do this before the workflow can run. If the check lists any other ref, delete it in Settings > Environments > forward-merge.

2. **Create the token and the secret.** The workflow's pushes must start other workflows, so the default `GITHUB_TOKEN` can't be used: its pushes start no CI and no alpha. Create a fine-grained personal access token (Settings > Developer settings > Personal access tokens > Fine-grained tokens) for this repository only, with **Contents**, **Pull requests** and **Workflows** each set to read and write. **Workflows** is needed because a push that changes anything under `.github/workflows/` is rejected without it. A GitHub App installation token isn't an option: it expires after an hour, and a stored secret can't renew it. A fine-grained token expires too, at the date you choose (GitHub allows up to a year), so put the date in a calendar. After it expires, runs fail at the first authenticated fetch or push, because the checkout uses the read-only token. Make a new token and set the secret again. Save it as a secret of the environment, not of the repository, in Settings > Environments > forward-merge > Add environment secret, named `FORWARD_MERGE_TOKEN`, or run `gh secret set FORWARD_MERGE_TOKEN --env forward-merge --repo alanbsmith/repo-cortex`. The run fails with a message that names the secret when it is empty. The token acts as its owner, so the owner's repository admin role is the actor that needs the bypass in step 4.
3. **Allow the branch in the `release` environment**, as [The `release` environment](#the-release-environment) says. The first push to `prerelease/alpha` starts the Release workflow, so the branch must be allowed first.
4. **Create the [ruleset](#the-ruleset)** below, with the owner.
5. **Create the branch from `main`:** `git push origin origin/main:refs/heads/prerelease/alpha`, or run `gh api --method POST repos/alanbsmith/repo-cortex/git/refs -f ref=refs/heads/prerelease/alpha -f sha="$(git rev-parse origin/main)"`. Its first push starts the Release workflow, which then waits for the owner's approval in the `release` environment. Don't create the branch before `v0.1.0` is published, or that run fails in Verify.

Check that merge commits are allowed in Settings > General > Pull Requests. They are today: merge commits, squash merging and rebase merging are all on, so no change is needed. The forward-merge workflow pushes its merge directly and doesn't depend on the setting, but resolving a conflict pull request does.

#### The ruleset

One ruleset protects the branch. Its bypass covers every rule in it, so the token, and the owner, could still force-push or delete the branch. Don't: an alpha's number is a commit count, so rewriting the branch makes a later alpha reuse a number, and npm refuses to publish a version twice. The Release run then fails until the count passes the last published number.

In Settings > Rules > Rulesets > New ruleset > New branch ruleset: name it `prerelease/alpha`, set Enforcement status to **Active**, and under Target branches choose Add target > Include by pattern and enter `prerelease/alpha`. Add the token's actor to the **Bypass list**, with **Always** allow (the Repository admin role, since the token acts as the owner from [step 2](#setup)). Tick **Restrict deletions**, **Block force pushes** and **Require a pull request before merging** with 0 required approvals and only **Merge** as the allowed merge method (merge commits keep a milestone's history intact), then **Require status checks to pass** with **Require branches to be up to date before merging** off, and add the same checks as `main` will have (from GitHub Actions): Typecheck, Lint, Test, Docs, Node 24 runtime, Workflow security, Commit messages, PR title and PR description. Or run the command below. Repository role 5 is Repository admin, and `integration_id` 15368 is GitHub Actions.

```bash
echo '{
  "name": "prerelease/alpha",
  "target": "branch",
  "enforcement": "active",
  "conditions": {"ref_name": {"include": ["refs/heads/prerelease/alpha"], "exclude": []}},
  "bypass_actors": [{"actor_id": 5, "actor_type": "RepositoryRole", "bypass_mode": "always"}],
  "rules": [
    {"type": "deletion"},
    {"type": "non_fast_forward"},
    {"type": "pull_request", "parameters": {
      "required_approving_review_count": 0,
      "dismiss_stale_reviews_on_push": false,
      "require_code_owner_review": false,
      "require_last_push_approval": false,
      "required_review_thread_resolution": false,
      "allowed_merge_methods": ["merge"]
    }},
    {"type": "required_status_checks", "parameters": {
      "strict_required_status_checks_policy": false,
      "do_not_enforce_on_create": true,
      "required_status_checks": [
        {"context": "Typecheck", "integration_id": 15368},
        {"context": "Lint", "integration_id": 15368},
        {"context": "Test", "integration_id": 15368},
        {"context": "Docs", "integration_id": 15368},
        {"context": "Node 24 runtime", "integration_id": 15368},
        {"context": "Workflow security", "integration_id": 15368},
        {"context": "Commit messages", "integration_id": 15368},
        {"context": "PR title", "integration_id": 15368},
        {"context": "PR description", "integration_id": 15368}
      ]
    }}
  ]
}' | gh api --method POST repos/alanbsmith/repo-cortex/rulesets --input -
```

Keep the check names in step with `main`'s ruleset: a renamed job blocks every merge into the branch, too.

Check the result, which only reads. The first command should list the ruleset, and the second its four rules and the one bypass actor:

```bash
gh api repos/alanbsmith/repo-cortex/rulesets --jq '.[] | "\(.id)\t\(.name)"'
gh api repos/alanbsmith/repo-cortex/rulesets/<id of prerelease/alpha> --jq '{rules: [.rules[].type], bypass_actors}'
```

### Dry run, step by step

A dry run goes through everything except the publish and the GitHub release. Try one before the first release, and whenever you change the workflow.

1. In GitHub, open Actions > Release > Run workflow.
2. Choose the branch or tag to run it on, and leave `dry-run` on. Or run `gh workflow run release.yml --ref <ref> -f dry-run=true`.
3. Wait for Verify, CI and Pack. The Publish and GitHub release jobs are skipped.
4. In the Pack job's log, read the file list that `npm publish --dry-run` prints. It's what the package would contain.
5. Download the `tarballs` artifact from the run. For a stable dry run, read `release-notes.md` as the GitHub release would show it.

A stable dry run from a branch checks the release that the `package.json` version would make, so the changelog needs that version's dated entry. A dry run on a tag that isn't on `main` warns instead of failing.

GitHub lets you run a workflow by hand only once its file is on the default branch, so the first dry run can't start until `release.yml` is on `main`. After that, it can run against any branch that has the file.

A dry run on `prerelease/alpha` shows the computed alpha version in the Verify and Pack logs and the `--tag alpha` flag in the publish dry run. It needs no changelog entry and writes no `release-notes.md`.

A dry run doesn't exercise the token exchange with npm. Only a real release shows that the trusted publisher settings are right.

### One-time npm setup

The owner did this once, in this order. The steps record the initial release setup, including the cleanup after the first publish, and stay here as a record.

1. Reserve the `@repo-cortex` org on npm. Run `npm login`. `npm view repo-cortex` should say the package isn't found.
2. Publish a bootstrap build by hand, once, with two-factor authentication. npm can configure a trusted publisher only for a package that exists.

   ```bash
   pnpm install --frozen-lockfile
   # set "version" in package.json to 0.1.0-bootstrap.0; don't commit it
   mkdir /tmp/repo-cortex-bootstrap
   pnpm pack --pack-destination /tmp/repo-cortex-bootstrap
   npm publish /tmp/repo-cortex-bootstrap/repo-cortex-0.1.0-bootstrap.0.tgz --access public --tag bootstrap --provenance=false
   git checkout -- package.json
   ```

3. Set up the [`release` environment](#the-release-environment) in GitHub, and run a [dry run](#dry-run-step-by-step).
4. On npmjs.com, open the package's Settings > Trusted Publisher > GitHub Actions. Use owner `alanbsmith`, repository `repo-cortex`, workflow filename `release.yml` and environment `release`. Tick **Allow npm publish** only. Or run `npm trust github repo-cortex --file release.yml --repo alanbsmith/repo-cortex --env release --allow-publish` (check `npm trust --help` first). The fields are case-sensitive, and npm doesn't check them when you save. npm expires a trusted publisher that has no successful publish within 2 days, so do this step last and push the tag the same day.
5. After the release is on npm, run `npm deprecate "repo-cortex@0.1.0-bootstrap.0" "Superseded by 0.1.0"`. Then, in Settings > Publishing access, choose "Require two-factor authentication and disallow tokens". Trusted publishing keeps working.

Provenance needs a public source repository, so the repo must be public before the first release.

### The three environments

Three environments hold what the release workflows need, so each secret and each approval is kept apart from the others. Only `main` or the release refs may use them, so a workflow run from any other branch can't read a secret. Set each one up before the workflow that names it first runs, because GitHub creates a missing environment with no protection.

| Environment     | Allowed refs                  | Secret                    | Used by                              | Setup                                                         |
| --------------- | ----------------------------- | ------------------------- | ------------------------------------ | ------------------------------------------------------------- |
| `release`       | `v*` tags, `prerelease/alpha` | none (trusted publishing) | Publish to npm                       | [The `release` environment](#the-release-environment)         |
| `release-tag`   | `main`                        | `RELEASE_TOKEN`           | Tag the release                      | [The `release-tag` environment](#the-release-tag-environment) |
| `forward-merge` | `main`                        | `FORWARD_MERGE_TOKEN`     | Forward merge and Release from alpha | [Keeping `prerelease/alpha` up to date](#setup)               |

The owner is the required reviewer of `release` and `release-tag`, with `prevent_self_review` off. `forward-merge` has no required reviewer, on purpose: the forward merge runs on every push to `main`, and Release from alpha uses the same environment, so both stay automatic.

### The `release` environment

The Publish job names `environment: release`, and this environment is the real guard on publishing. npm's trusted publisher checks the repository, the workflow file and the environment name, but not the branch or tag. Without a limit on the environment, anyone who can push a branch could edit `release.yml` there, run it, and publish with valid provenance. So the environment does two things:

- It allows only version tags (`v*`) and the `prerelease/alpha` branch, so a workflow run from any other branch can't use it. The `v*` tag ruleset (see [Repository settings](#repository-settings)) then limits who can create a release tag.
- It requires the owner to approve a run before the Publish job starts. This stops anyone who isn't an administrator of the repo. An administrator (today only the owner) can bypass the review and start the job without approval, because the setup below leaves bypass on.

GitHub creates a missing environment with no protection the first time a workflow names it, so set this up before the dry run and the first tag. The setup is:

- Deployment branches and tags: **Selected branches and tags**, which the API calls `deployment_branch_policy` `{"protected_branches": false, "custom_branch_policies": true}`.
- Two allowed refs: the tag pattern `v*` and the branch `prerelease/alpha`. No other branch is allowed. `main` isn't one of them: the Tag job runs in the [`release-tag` environment](#the-release-tag-environment), so the publish jobs and the tag token stay apart.
- Required reviewer: the owner (`alanbsmith`), with "Allow administrators to bypass" left on and `prevent_self_review` off, so a solo owner can approve their own release. To make approval strict for administrators too, clear **Allow administrators to bypass configured protection rules** in the environment's settings. The REST `PUT` has no field for it.

GitHub may refuse required reviewers and ref limits on a private repository, so make the repo public first. A refusal shows up as an error from the commands below.

**In GitHub:** open Settings > Environments > New environment, and name it `release`. Tick **Required reviewers**, add the owner, leave **Prevent self-review** off, and save. Under **Deployment branches and tags**, choose **Selected branches and tags**, then Add deployment branch or tag rule, set the type to **Tag**, enter `v*` and save. Add the rule again with the type **Branch** and the name `prerelease/alpha`.

**With the GitHub CLI:** run these in a signed-in `gh`, from any directory. They work in bash and fish. The user id `4818182` is the owner's; `gh api users/alanbsmith --jq .id` shows it.

```bash
echo '{"deployment_branch_policy": {"protected_branches": false, "custom_branch_policies": true}, "prevent_self_review": false, "reviewers": [{"type": "User", "id": 4818182}]}' | gh api --method PUT repos/alanbsmith/repo-cortex/environments/release --input -
gh api --method POST repos/alanbsmith/repo-cortex/environments/release/deployment-branch-policies -f name='v*' -f type=tag
gh api --method POST repos/alanbsmith/repo-cortex/environments/release/deployment-branch-policies -f name='prerelease/alpha' -f type=branch
```

Each allowed ref is one more `POST` with its `name` and `type` (`tag` or `branch`). Don't add any other. An extra ref opens a path to publishing.

Check the result, which only reads. It should print exactly two lines, `tag	v*` and `branch	prerelease/alpha`:

```bash
gh api repos/alanbsmith/repo-cortex/environments/release/deployment-branch-policies --paginate --jq '.branch_policies[] | "\(.type)\t\(.name)"'
gh api repos/alanbsmith/repo-cortex/environments/release --jq '.protection_rules'
```

The second command lists the `required_reviewers` rule with the owner and `prevent_self_review: false`, and a `branch_policy` rule.

If the first command lists any ref other than these two, delete it in Settings > Environments > release, and run the command again. Do this before configuring npm trust.

### The `release-tag` environment

The Tag job creates the release tag with `RELEASE_TOKEN`. The job runs in its own environment, `release-tag`, apart from `release`, so the jobs that publish can't read the token and the job that holds it can't publish. A tag made with the default `GITHUB_TOKEN` starts no workflow, so the tag-push run wouldn't start. [Decision 0020](cortex/decisions/0020-create-release-tags-from-a-workflow-with-the-owners-token.md) has the reasons.

- **Allowed refs:** the `main` branch only. A run from any other branch can't use the environment or read the secret, whatever its workflow file says. A run with a version also has to run from `main`.
- **Approval:** the owner (`alanbsmith`) must approve the Tag job. As in `release`, an administrator can bypass the review unless that setting is cleared, and `prevent_self_review` is off. The approval is what guards who can tag.
- **Secret:** `RELEASE_TOKEN`, a secret of this environment, not of the repository.
- **Expiry:** the token expires on 2027-12-06. Put the date in a calendar. After it expires, the Tag job fails with an authentication error, or with the message that names the secret when it is empty. Make a new token, set the secret again and update the date here.

Set it up before the first run with a version. GitHub creates a missing environment with no protection when a workflow first names it.

1. Create the environment, with the owner as reviewer and `main` as its only allowed ref. In GitHub, open Settings > Environments > New environment, name it `release-tag`, tick **Required reviewers**, add the owner, leave **Prevent self-review** off and save. Under **Deployment branches and tags**, choose **Selected branches and tags**, then Add deployment branch or tag rule, set the type to **Branch**, enter `main` and save. Or, from a terminal:

   ```bash
   echo '{"deployment_branch_policy": {"protected_branches": false, "custom_branch_policies": true}, "prevent_self_review": false, "reviewers": [{"type": "User", "id": 4818182}]}' | gh api --method PUT repos/alanbsmith/repo-cortex/environments/release-tag --input -
   gh api --method POST repos/alanbsmith/repo-cortex/environments/release-tag/deployment-branch-policies -f name='main' -f type=branch
   ```

2. In GitHub, create a fine-grained personal access token (Settings > Developer settings > Personal access tokens > Fine-grained tokens) for this repository only, with **Contents** set to read and write and nothing else. The token acts as its owner, whose admin role already bypasses the `v*` tag ruleset, so the ruleset needs no change.
3. Save it as a secret of the environment, in Settings > Environments > release-tag > Add environment secret, named `RELEASE_TOKEN`. Or, from a terminal, run `gh secret set RELEASE_TOKEN --env release-tag --repo alanbsmith/repo-cortex`.

Check the result, which only reads. The first command should print exactly one line, `branch	main`. The second lists the `required_reviewers` rule with the owner:

```bash
gh api repos/alanbsmith/repo-cortex/environments/release-tag/deployment-branch-policies --paginate --jq '.branch_policies[] | "\(.type)\t\(.name)"'
gh api repos/alanbsmith/repo-cortex/environments/release-tag --jq '.protection_rules'
```
