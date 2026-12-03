#!/usr/bin/env node
// In a checkout (src/ exists) this runs the TypeScript sources, which Node runs by stripping types, so a
// stale dist/ is never used while developing. The published package ships dist/ and not src/, so an
// installed repo-cortex runs the compiled CLI.
import { existsSync } from "node:fs";

const sources = new URL("../src/cli.ts", import.meta.url);
const { main, UsageError } = await import(
  existsSync(sources)
    ? sources.href
    : new URL("../dist/cli.js", import.meta.url).href
);

try {
  process.exitCode = main(process.argv.slice(2));
} catch (err) {
  if (err instanceof UsageError) {
    // The person's mistake: the message says what to do.
    console.error(`repo-cortex: ${err.message}`);
    process.exitCode = 2;
  } else {
    // A bug: show the stack so it can be reported.
    console.error("repo-cortex: unexpected error. Please report it.");
    console.error(err);
    process.exitCode = 70;
  }
}
