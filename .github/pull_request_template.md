<!--
The title is a Conventional Commit, like `feat(check): Warn about a stale milestone log`: a type, an optional scope, then a subject that starts with a capital. commitlint.config.js lists the scopes.
-->

## Summary

<!-- What changed and why. Link the issue it fixes: "Fixes #123". -->

## Release Category

<!--
The changelog heading this PR goes under. Write one of:
- CLI: commands, flags, output and exit codes
- Check: the rules of `repo-cortex check`, including any change that can fail a cortex that passed
- Templates: what `init`, `decision` and `snippet` write
- Skill: skills/build-cortex
- Documentation: the README, CONTRIBUTING.md and the docs
- Infrastructure: CI, the release workflow, build and repo tooling, tests
-->

## Release Notes

<!--
What users should know, in a sentence or two, for the changelog. Needed for `feat`, `fix` and `perf` PRs and breaking changes; other PRs may write `None`. A Check PR that can fail a cortex that passed says what newly fails.
-->

## Breaking Changes

<!--
Only for a breaking change, which also needs a `!` after the type or scope in the title (`feat(cli)!: ...`). Say what breaks and how to upgrade. Leave this section empty if nothing breaks.
-->

## Checklist

- [ ] `pnpm verify` passes
- [ ] `skills/build-cortex/` matches, if a command, flag or output it relies on changed
- [ ] The cortex has any decision this PR made, as `status: proposed`
