/** `repo-cortex skill`: copy the bundled skills into a project's or the user's .claude/skills/. */
import {
  cpSync,
  existsSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { packageDir } from "./package-dir.ts";
import { pinCommands } from "./pin.ts";

const SKILLS = join(packageDir, "skills");

export function installSkills({
  root,
  global = false,
  force = false,
  version,
}: {
  root: string;
  global?: boolean;
  force?: boolean;
  /** The CLI version the copy pins its commands to. Defaults to this package's. */
  version?: string;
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
    // The copy outlives this version of the CLI, so its commands name the version that wrote it.
    for (const file of markdownFiles(dest)) {
      writeFileSync(file, pinCommands(readFileSync(file, "utf8"), version));
    }
    installed.push(entry.name);
  }
  return { installed, skipped, target };
}

function markdownFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return markdownFiles(path);
    return e.name.endsWith(".md") ? [path] : [];
  });
}
