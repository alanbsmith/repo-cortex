<!--
The title is a Conventional Commit, like `feat(check): Warn about a stale milestone log`: a type, an optional scope, then a subject that starts with a capital. commitlint.config.js lists the scopes.
-->

## Summary

<!-- What changed and why. Link the issue it fixes: "Fixes #123". -->

## Breaking Changes

<!--
Only for a breaking change, which also needs a `!` after the type or scope in the title (`feat(cli)!: ...`). Say what breaks and how to upgrade. Delete this section if nothing breaks.
-->

## Checklist

- [ ] `pnpm verify` passes
- [ ] `skills/build-cortex/` matches, if a command, flag or output it relies on changed
- [ ] The cortex has any decision this PR made, as `status: proposed`
