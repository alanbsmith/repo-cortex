# repo-cortex

A TypeScript CLI (`bin/repo-cortex.js`, `src/`) and a skill (`skills/build-cortex/`) for building a cortex: a folder of Markdown that holds the why behind a repo.

## The cortex

For planning or "why" questions, start at `cortex/README.md` and open only the files it points to; don't grep the repo first. At the end of a session, update `cortex/now.md` if the focus moved, add a line to the milestone's log in `cortex/milestones/` if there is one, and record any decision you made in `cortex/decisions/` as `status: proposed` (`pnpm cortex decision "<title>"`). Run `pnpm check:cortex` after editing the cortex.

## Setup

Node 26 (`.nvmrc`) and pnpm (pinned by `packageManager`). `pnpm install` also installs the git hooks: lint-staged before a commit, commitlint on its message.

## Commands

```bash
pnpm verify                 # typecheck, lint, format check, knip, tests and the cortex check
pnpm typecheck              # tsc
pnpm lint                   # oxlint
pnpm format                 # prettier --write
pnpm knip                   # unused files, exports and dependencies
pnpm test                   # Vitest
pnpm lint:docs              # Vale on the docs, the skill and the cortex (needs vale installed)
pnpm build                  # compile src/ to dist/ (runs on prepack)
pnpm cortex <command>       # run the CLI from source, like `pnpm cortex check -C ../other-repo`
```

## Layout

- `src/cli.ts` parses arguments with `node:util`'s `parseArgs` and calls one module per command: `init.ts`, `check.ts`, `decision.ts`, `list.ts`, `skill.ts`. No CLI library until the commands need one, and then commander ([decision 0008](cortex/decisions/0008-no-cli-library-until-the-commands-need-one.md)).
- `src/frontmatter.ts` reads and writes the flat front matter. `src/template.ts` renders `templates/` (`{{var}}`, and `<!-- if:flag -->` / `<!-- endif:flag -->` blocks). `src/repo.ts` holds the path, git and slug helpers. `src/package-dir.ts` finds the package root from `src/` or `dist/`.
- `bin/repo-cortex.js` runs `src/cli.ts` in a checkout and `dist/cli.js` when installed ([decision 0006](cortex/decisions/0006-typescript-on-node-26.md)).
- `templates/cortex/` is what `init` writes, `templates/decision.md` what `decision` writes, and `templates/snippet.md` the paragraph for a repo's agent instructions. Prettier skips `templates/`, so what `init` writes stays byte for byte.
- `skills/build-cortex/` ships in the package and calls the CLI, so a change to a command, flag or output it relies on must be reflected in its SKILL.md and references.

## Conventions

- Only erasable TypeScript syntax (no enums or parameter properties), so Node can run the source directly. The published code must run on Node 24 ([decision 0010](cortex/decisions/0010-node-24-is-the-runtime-floor.md)).
- Commits and PR titles are Conventional Commits with a capitalized subject and an optional scope from `commitlint.config.js`: `feat(check): Warn about a stale milestone log`.
- Messages and docs in plain American English, short sentences.
- A new check comes with a test in `test/check.test.ts` for the case it catches, and stays generic ([decision 0005](cortex/decisions/0005-check-only-what-every-cortex-shares.md)).
