---
summary: The CLI is plain ES-module JavaScript on Node 20 or later, with no runtime or build dependencies.
status: superseded
decided-by: owner, on a recommendation
date: 2026-12-02
updated: 2026-12-02
superseded-by: "0006"
---

# 0004: Plain JavaScript with no dependencies

**Decision:** the CLI is plain JavaScript (ES modules, JSDoc types) that runs on Node 20 or later as published, with no dependencies and no build step. Front matter is a flat subset of YAML parsed by `src/frontmatter.js`; tests use `node:test`.

**Why:** it runs through `npx` in repos with any stack, including ones that aren't JavaScript projects, so it should install fast and never conflict with anything. Node strips TypeScript types only outside `node_modules`, so TypeScript would need a compile step to publish. The front matter cortex files use has no nesting, so a YAML library would be weight for nothing.

**Weighed:** TypeScript compiled with `tsc`. Worth revisiting if the code grows enough that types pay for the build.

**Consequences:** front matter stays flat: `key: value` and one-line lists. A cortex that needs nested front matter would need a YAML parser here first.
