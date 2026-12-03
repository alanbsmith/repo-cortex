---
summary: Develop on Node 26; the published package runs on Node 24 or later, which CI checks by installing the tarball on Node 24.
status: accepted
decided-by: owner, on a recommendation
date: 2026-12-02
updated: 2026-12-02
links: ["../../package.json", "../../.github/workflows/ci.yml"]
---

# 0010: Node 24 is the runtime floor

**Decision:** `.nvmrc` is 26, for development and CI. `engines` in `package.json` is `>=24`, and CI's Node 24 runtime job installs the packed tarball on Node 24 and runs it.

**Why:** the owner develops on Node 26 for its built-in TypeScript support, but doesn't want to force anyone to upgrade when it isn't necessary. The tool runs through `npx` in other people's repos, many of them on the current LTS, Node 24, and the compiled output only needs what Node 24 has.

**Weighed:** `>=26`, which matches "use Node 26" literally but stops anyone on 24 from running `npx repo-cortex`.

**Consequences:** the source can't use an API that's only in Node 26 unless the floor moves.
