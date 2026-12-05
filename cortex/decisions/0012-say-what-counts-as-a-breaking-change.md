---
summary: Breaking means a command, flag, exit code, JSON field, structural requirement, the CLI behavior the skill calls, or the Node floor changes so that something that worked can stop working. A new or stricter check rule is minor, called out under Check in the release notes. 0.x puts breaking changes in minor releases.
status: proposed
decided-by: owner, on a recommendation
date: 2026-12-04
updated: 2026-12-04
links: ["../../CONTRIBUTING.md", "../../src/cli.ts", "../../src/check.ts", "0005-check-only-what-every-cortex-shares.md", "0010-node-24-is-the-runtime-floor.md"]
---

# 0012: Say what counts as a breaking change

**Decision:** a change is breaking when a script, CI job or cortex that worked before can stop working with no edit. The test is the public surface below, not the size of the diff. Until 1.0, a breaking change bumps the minor version; a patch never changes the surface. [CONTRIBUTING.md](../../CONTRIBUTING.md#what-the-versions-mean) holds the same list for contributors.

A change to the check's rules is the one exception to "can stop working": a new or stricter rule is minor and not flagged as breaking, on one condition. Every change that can turn a passing CI run red is called out under the `Check` heading of the changelog and in the release notes.

| Surface                            | Breaking                                                                                                   | Minor                                                                                            | Patch                                                             |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| Commands and flags                 | Remove or rename one, change a default, change what a flag means, reject input it took                     | Add a command or flag                                                                            | Reword help text or an error message                              |
| Exit codes (`0`, `1`, `2`, `70`)   | Change what one means, or exit nonzero where it exited `0`, except through a check-rule change             | Add a code for a case that had none; a check-rule change that moves a `0` to a `1` (next row)    | None                                                              |
| `--json` of `check` and `list`     | Remove or rename a field, change its type, remove a `kind` value                                           | Add a field or a `kind` value                                                                    | None. `message` and line numbers aren't part of the surface       |
| `check` errors and warnings        | None, by itself (see Why)                                                                                  | Add a rule, make one stricter, turn a warning into an error, fix a false negative; remove a rule | Fix a false positive or a crash                                   |
| `init` and `decision` output       | Rename or remove a file, a front matter key or a heading that `check` or the skill needs                   | Add a file or a section                                                                          | Reword the text                                                   |
| `snippet` output                   | Drop or change a command or path a repo's agent instructions rely on                                       | Add to the paragraph                                                                             | Reword it                                                         |
| Front matter                       | Read a valid, existing file differently, or stop reading something it read; require a new key or structure | Add an optional key; read more than before                                                       | Fix a parsing bug, when every supported file still reads the same |
| What the installed skill relies on | Change the CLI behavior its commands invoke (see Why)                                                      | Add steps to the skill that ships                                                                | Fix wording                                                       |
| `engines.node`                     | Raise the floor, whatever the reason                                                                       | Lower it                                                                                         | None                                                              |

**Why:**

- **Check rules.** A check is a contract that CI turns into a red build, so a new rule can fail a repo that changed nothing. In 0.x the label makes no difference to the version, because a breaking change bumps the minor anyway. The difference is whether the change is flagged: `!` in the PR title, a Breaking Changes section, and a `Breaking changes` entry in the changelog. Flagging every new rule would bury the changes that really break a script, and [decision 0005](0005-check-only-what-every-cortex-shares.md) already limits the check to rules every cortex shares. Rule changes are minor, but each is listed under `Check` and named in the release notes. Ordinary warnings fail only under `--strict`, and `(info)` warnings never fail. The default npm range for 0.x (`^0.2.0`, `~0.2.0` and `0.2` all mean `>=0.2.0 <0.3.0`) already holds back a minor's new rules, and a patch never adds one.
- **Exit codes.** A check-rule change moves a `0` to a `1` without changing what the code means, so it isn't a breaking exit-code change. That exception covers every rule change classed as minor, not only new rules.
- **Templates.** `init` and `decision` write files once, so existing cortexes don't change. A rename or removal matters when `check` or the skill expects the old name, and the check then fails on a cortex that was fine before.
- **`--json`.** A script reads fields and `kind` values by name, so removing or retyping one breaks it. Adding one doesn't, and `message` is text for people.
- **`snippet`.** A repo pastes its paragraph into its own agent instructions. Rewording is safe, but dropping a command it names breaks the repo without touching a file, key or heading.
- **Front matter.** A new required key or structure can reject an existing cortex while parsing nothing differently, so it is breaking. A new optional key is minor. A parsing fix is a patch only if every supported file still reads the same.
- **Skill.** Updating the package can't change an installed copy, because `repo-cortex skill` never overwrites without `--force`. What an installed copy depends on is the CLI behavior its commands invoke, so a change there is what breaks it. Which CLI range a skill needs is for the issue that pins it.
- **Node floor.** Raising it is breaking because [decision 0010](0010-node-24-is-the-runtime-floor.md) set it so `npx repo-cortex` keeps working for people on Node 24.
- **0.x.** The promise is the one Semantic Versioning makes anyway, said out loud: patches are safe to take, minors may break, and each break is flagged as above.

**Weighed:** counting a new error as breaking, as a linter with a configuration file might, because users there choose their rules and `check` has no configuration. Counting only the CLI as the surface, which leaves out `--json` and the check's exit code, the two things a script depends on most.

**Consequences:** a PR that changes a surface in the Breaking column needs `!` in its title. A PR that changes a check rule is categorized `Check` and says in its release notes what newly fails. What 1.0 needs, and whether a new error is still minor after 1.0, aren't decided; see the open question in [open-questions.md](../open-questions.md#what-does-10-mean).
