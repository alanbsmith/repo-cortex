# repo-cortex

A TypeScript CLI (`bin/repo-cortex.js`, `src/`) and a skill (`skills/build-cortex/`) for building a cortex: a folder of Markdown that holds the why behind a repo.

## The cortex

For planning or "why" questions, start at `cortex/README.md` and open only the files it points to; don't grep the repo first. At the end of a session, update `cortex/now.md` if the focus moved, add a line to the milestone's log in `cortex/milestones/` if there is one, and record any decision you made in `cortex/decisions/` as `status: proposed` (`pnpm cortex decision "<title>"`). Run `pnpm check:cortex` after editing the cortex.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) before you change the repo. It has setup, the commands and CI checks, the commit and PR rules, and the writing style. Run `pnpm verify` before you commit.

## Layout

- `src/cli.ts` parses arguments with `node:util`'s `parseArgs` and calls one module per command: `init.ts`, `check.ts`, `decision.ts`, `list.ts`, `skill.ts`. No CLI library until the commands need one, and then commander ([decision 0008](cortex/decisions/0008-no-cli-library-until-the-commands-need-one.md)).
- `src/frontmatter.ts` reads and writes the flat front matter. `src/template.ts` renders `templates/` (`{{var}}`, and `<!-- if:flag -->` / `<!-- endif:flag -->` blocks). `src/repo.ts` holds the path, git and slug helpers. `src/package-dir.ts` finds the package root from `src/` or `dist/`.
- `bin/repo-cortex.js` runs `src/cli.ts` in a checkout and `dist/cli.js` when installed ([decision 0006](cortex/decisions/0006-typescript-on-node-26.md)).
- `templates/cortex/` is what `init` writes, `templates/decision.md` what `decision` writes, and `templates/snippet.md` the paragraph for a repo's agent instructions. Prettier skips `templates/`, so what `init` writes stays byte for byte.
- `skills/build-cortex/` ships in the package and calls the CLI, so a change to a command, flag or output it relies on must be reflected in its SKILL.md and references.

## Conventions

- Only erasable TypeScript syntax (no enums or parameter properties), so Node can run the source directly.
- A new check comes with a test in `test/check.test.ts` for the case it catches, and stays generic ([decision 0005](cortex/decisions/0005-check-only-what-every-cortex-shares.md)).
