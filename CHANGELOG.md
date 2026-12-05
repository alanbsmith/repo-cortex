# Changelog

What changed in each release of repo-cortex, newest first. Each entry is written from the pull requests merged since the previous release, grouped by their release category. [CONTRIBUTING.md](CONTRIBUTING.md#releases) says what the versions mean and how an entry is made.

Anything under **Check** can fail a cortex that passed before, so read it before you upgrade. **Breaking changes** come first when there are any.

## Releases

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
