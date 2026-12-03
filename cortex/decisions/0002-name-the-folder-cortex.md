---
summary: The folder is cortex/ by default, and --dir or CORTEX_DIR picks any other name.
status: accepted
decided-by: owner
date: 2026-12-02
updated: 2026-12-02
---

# 0002: Name the folder cortex

**Decision:** `repo-cortex init` writes `cortex/`, and every command looks there when no folder is given. `--dir` or `CORTEX_DIR` picks any other name.

**Why:** the owner found "brain" odd as a folder name in other repos, and `repo-cortex` was available on npm. The folder and the package share a name, so a reader who finds `cortex/` can find the tool.

**Weighed:** `brain/`. The owner was open to other names; none was proposed.

**Consequences:** a repo that keeps its cortex under another name passes `--dir` to every command, and `init` writes that `--dir` into the commands it puts in the cortex and the snippet.
