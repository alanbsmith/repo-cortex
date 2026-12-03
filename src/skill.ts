/** `repo-cortex skill`: copy the bundled skills into a project's or the user's .claude/skills/. */
import { cpSync, existsSync, readdirSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { packageDir } from "./package-dir.ts";

const SKILLS = join(packageDir, "skills");

export function installSkills({
  root,
  global = false,
  force = false,
}: {
  root: string;
  global?: boolean;
  force?: boolean;
}): { installed: string[]; skipped: string[]; target: string } {
  const target = global
    ? join(homedir(), ".claude", "skills")
    : join(root, ".claude", "skills");
  const installed: string[] = [];
  const skipped: string[] = [];
  // Each skill is a folder; anything else in skills/ isn't one.
  for (const entry of readdirSync(SKILLS, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const dest = join(target, entry.name);
    if (existsSync(dest) && !force) {
      skipped.push(entry.name);
      continue;
    }
    // Replace, not merge, so a file removed from the skill doesn't linger in the installed copy.
    rmSync(dest, { recursive: true, force: true });
    cpSync(join(SKILLS, entry.name), dest, { recursive: true });
    installed.push(entry.name);
  }
  return { installed, skipped, target };
}
