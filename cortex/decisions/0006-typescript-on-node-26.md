---
summary: The source is TypeScript, run by Node 26's type stripping in development and compiled to dist/ with the latest TypeScript for publishing.
status: accepted
decided-by: owner
date: 2026-12-02
updated: 2026-12-02
supersedes: "0004"
links: ["../../tsconfig.json", "../../tsconfig.build.json", "../../bin/repo-cortex.js"]
---

# 0006: TypeScript on Node 26

**Decision:** the source in `src/` and the tests in `test/` are TypeScript. Development uses Node 26 (`.nvmrc`), which runs the `.ts` files directly by stripping types, so `bin/repo-cortex.js` runs `src/cli.ts` in a checkout. Publishing compiles `src/` to `dist/` with TypeScript 7 (`tsconfig.build.json`), because Node doesn't strip types inside `node_modules`. The installed `bin/repo-cortex.js` runs `dist/cli.js`.

**Why:** the owner asked for Node 26 and the latest TypeScript. It replaces the plain JavaScript of [decision 0004](0004-plain-javascript-with-no-dependencies.md), which this session chose before the owner had said what stack they wanted.

**Weighed:** keeping plain JavaScript with JSDoc types, which needs no build. The owner's stack wins over saving one build step.

**Consequences:** `erasableSyntaxOnly` is on, so the source uses only syntax Node can strip (no enums, no parameter properties). `pnpm build` runs on `prepack`, and CI checks that the packed tarball runs. The runtime floor is a separate choice ([decision 0010](0010-node-24-is-the-runtime-floor.md)).
