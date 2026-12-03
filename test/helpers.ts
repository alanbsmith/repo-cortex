import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterAll } from "vitest";
import { init } from "../src/init.ts";

process.env.CORTEX_TODAY = "2026-12-02";
// A developer's own CORTEX_DIR would point every test at the wrong folder.
delete process.env.CORTEX_DIR;

const DATE = "2026-12-01T12:00:00";
const gitEnv = (date: string) => ({
  ...process.env,
  GIT_AUTHOR_DATE: date,
  GIT_COMMITTER_DATE: date,
});
export const git = (root: string, args: string[], date = DATE) =>
  execFileSync(
    "git",
    [
      "-C",
      root,
      "-c",
      "user.name=t",
      "-c",
      "user.email=t@example.com",
      "-c",
      "commit.gpgsign=false",
      ...args,
    ],
    { env: gitEnv(date), stdio: "pipe" },
  );

export const read = (root: string, p: string): string =>
  readFileSync(join(root, p), "utf8");

export function write(root: string, p: string, text: string): void {
  mkdirSync(dirname(join(root, p)), { recursive: true });
  writeFileSync(join(root, p), text);
}

export function commit(root: string, msg = "change", date = DATE): void {
  git(root, ["add", "."]);
  git(root, ["commit", "-q", "--no-verify", "-m", msg], date);
}

const made: string[] = [];
afterAll(() => {
  for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true });
});

export function tempDir(): string {
  const d = mkdtempSync(join(tmpdir(), "repo-cortex-"));
  made.push(d);
  return d;
}

/** A decision file's text. */
export function decision(
  number: string,
  front: Record<string, string> = {},
  body = "**Decision:** x.\n\n**Why:** y.\n",
): string {
  const data = {
    summary: "s",
    status: "accepted",
    "decided-by": "owner",
    date: "2026-12-01",
    updated: "2026-12-01",
    ...front,
  };
  const lines = Object.entries(data)
    .filter(([, v]) => v !== "")
    .map(([k, v]) => `${k}: ${v}`);
  return `---\n${lines.join("\n")}\n---\n\n# ${number}: X\n\n${body}`;
}

/**
 * A temporary repo with a filled-in cortex that passes the check, committed on `main` unless `git` is
 * false. `sub` puts the repo's cortex in a subfolder, like a package in a monorepo; the returned root is
 * that subfolder.
 */
export function makeRepo({
  git: withGit = true,
  sub = "",
}: { git?: boolean; sub?: string } = {}): string {
  const top = tempDir();
  const root = sub ? join(top, sub) : top;
  write(root, "src/cli.js", "");
  write(root, "CLAUDE.md", "# Claude\n");
  init({
    root,
    dir: "cortex",
    repo: "acme/widget",
    visibility: "public",
    milestones: true,
    date: "2026-12-01",
  });
  // Clear the scaffold's TODO markers, and accept 0001 as the owner would, so a test starts from a clean check.
  write(
    root,
    "cortex/README.md",
    read(root, "cortex/README.md")
      .replace(/TODO\(cortex\)/g, "done")
      .replace(/<!-- done[\s\S]*?-->\n/g, ""),
  );
  const d = "cortex/decisions/0001-keep-a-cortex.md";
  write(root, d, read(root, d).replace("status: proposed", "status: accepted"));
  write(
    root,
    "cortex/now.md",
    "---\nsummary: Now.\nupdated: 2026-12-01\n---\n\n# Now\n\nFocus is `src/cli.js`.\n",
  );
  write(
    root,
    "cortex/open-questions.md",
    "---\nsummary: Open.\nupdated: 2026-12-01\n---\n\n# Open questions\n\n## Scale?\n\n- **Why it's open:** unknown.\n- **Reopen when:** it's slow.\n",
  );
  write(
    root,
    "cortex/glossary.md",
    "---\nsummary: Terms.\nupdated: 2026-12-01\n---\n\n# Glossary\n",
  );
  write(
    root,
    "cortex/milestones/README.md",
    "---\nsummary: Milestones.\nupdated: 2026-12-01\n---\n\n# Milestones\n",
  );
  if (withGit) {
    git(top, ["init", "-q", "-b", "main"]);
    commit(top, "init");
  }
  return root;
}
