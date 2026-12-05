---
summary: Publish one unscoped package, repo-cortex, and reserve the @repo-cortex npm org for a possible second package.
links: ["../../package.json"]
status: proposed
decided-by: owner, on a recommendation
date: 2026-12-04
updated: 2026-12-04
---

# 0014: The package is the unscoped repo-cortex

**Decision:** the package is the unscoped `repo-cortex`, so `npx repo-cortex` works. The owner reserves the `@repo-cortex` npm org now. No scoped packages exist until a second package does.

**Why:** the owner accepted this on a recommendation. The short name is the one people type, and reserving the org now keeps the scoped names free.

**Weighed:** a scoped package, `@repo-cortex/repo-cortex` or similar, from the start. It makes the command longer for no gain while there is one package.

**Consequences:** if a second package ever comes, the packages move under `@repo-cortex/` and `repo-cortex` becomes a thin wrapper, so `npx repo-cortex` keeps working.
