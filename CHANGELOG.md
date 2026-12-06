# Changelog

What changed in each release of repo-cortex, newest first. Each entry is written from the pull requests merged since the previous release, grouped by their release category. [CONTRIBUTING.md](CONTRIBUTING.md#releases) says what the versions mean and how an entry is made.

Anything under **Check** can fail a cortex that passed before, so read it before you upgrade. **Breaking changes** come first when there are any.

## Releases

### 0.2.0 (2026-12-05)

Connectomes: the build-cortex skill can now connect several repos' cortexes, so an agent can plan across them. It's built by hand with the skill for now; CLI support waits until a third member joins the first connectome. Nothing newly fails `check`. An installed skill keeps calling `npx repo-cortex@0.1` until you update it with `npx repo-cortex@latest skill --force`, which pins it to `@0.2`.

#### CLI

- fix(cli): Quote superseded-by like supersedes ([#49](https://github.com/alanbsmith/repo-cortex/pull/49), [@alanbsmith](https://github.com/alanbsmith))
  `decision --supersedes` now writes `superseded-by:` quoted, like `supersedes:`, so YAML readers keep the leading zeros. Existing unquoted values still pass `check`.

#### Check

- fix(check): Skip stale paths in a superseded decision ([#46](https://github.com/alanbsmith/repo-cortex/pull/46), [@alanbsmith](https://github.com/alanbsmith))
  `check` no longer reports moved paths or dead links outside the cortex in a decision whose replacement was accepted. Nothing newly fails.

#### Skill

- feat(skill): Add a connectome path to the build-cortex skill ([#41](https://github.com/alanbsmith/repo-cortex/pull/41), [@alanbsmith](https://github.com/alanbsmith))
  The build-cortex skill can build a **connectome**: a cortex that joins several repos' cortexes, with contracts between them, cross-repo plans, and links both ways that respect what each repo may say in public. See `skills/build-cortex/references/connectome.md`.

#### Templates

- `init --related` adds `Role` and `Cortex` columns to `related-projects.md`, so a repo can name its connectome and link each neighbor's cortex ([#41](https://github.com/alanbsmith/repo-cortex/pull/41)).

#### Documentation

- docs: Update the docs for the published package ([#32](https://github.com/alanbsmith/repo-cortex/pull/32), [@alanbsmith](https://github.com/alanbsmith))
- docs: Use one ruleset on prerelease/alpha ([#33](https://github.com/alanbsmith/repo-cortex/pull/33), [@alanbsmith](https://github.com/alanbsmith))
- docs: Close the Publish package prep milestone ([#34](https://github.com/alanbsmith/repo-cortex/pull/34), [@alanbsmith](https://github.com/alanbsmith))
- docs: Remove the finished Public repo prep milestone file ([#35](https://github.com/alanbsmith/repo-cortex/pull/35), [@alanbsmith](https://github.com/alanbsmith))
- docs(cortex): Move the focus to Documentation after Connectome ([#47](https://github.com/alanbsmith/repo-cortex/pull/47), [@alanbsmith](https://github.com/alanbsmith))

#### Infrastructure

- chore: Run Vale in pnpm verify ([#48](https://github.com/alanbsmith/repo-cortex/pull/48), [@alanbsmith](https://github.com/alanbsmith))

### 0.1.0 (2026-12-05)

The first release of repo-cortex: a CLI and a skill for building a cortex, a folder of plain Markdown that holds the why behind a repo. While the version is 0.x, a patch never changes what a script, a CI job or a cortex can depend on, and a minor release may. [CONTRIBUTING.md](CONTRIBUTING.md#what-the-versions-mean) says what counts as breaking, and [decision 0013](cortex/decisions/0013-say-what-counts-as-a-breaking-change.md) says why.

#### CLI

- `init` scaffolds a cortex from the templates.
- `check` checks front matter, links, paths, the index, decisions and staleness.
- `decision` starts a numbered decision.
- `list` prints each file's summary and each decision's status.
- `snippet` prints the paragraph for CLAUDE.md or AGENTS.md.
- `skill` installs the `build-cortex` skill.
- `check` exits 0 on success, 1 when the check failed, 2 on a usage error and 70 on a bug. `--strict` fails on warnings too, except the ones marked `(info)`.

#### Templates

- A cortex has a `README.md` index, `now.md`, `open-questions.md`, `glossary.md` and numbered files in `decisions/`, plus optional `milestones/` and `related-projects.md`. Every file starts with a `summary:` and an `updated:` date.

#### Skill

- The `build-cortex` skill surveys a repo, interviews the owner, writes decisions and maps where decisions and project context live, wires the cortex into the agent instructions and CI, and tests it with a cold read. The installed skill pins its commands to `npx repo-cortex@0.1`, so they stay on the 0.1 release line.
