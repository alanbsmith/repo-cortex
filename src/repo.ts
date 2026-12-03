/** Finding the cortex, reading its files, and asking git about the repo. */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { UsageError } from "./errors.ts";

/** The folder name `init` writes and every command finds without --dir. */
export const DEFAULT_DIR = "cortex";

/**
 * The cortex folder, relative to `root` with forward slashes and no trailing slash: the given one,
 * $CORTEX_DIR, or "cortex".
 * `cortex/`, `./cortex` and an absolute path inside the repo all come out as `cortex`.
 */
export function resolveDir(root: string, dir?: string): string {
  const given = dir ?? process.env.CORTEX_DIR;
  if (given === undefined || given === "") return DEFAULT_DIR;
  const rel = relative(resolve(root), resolve(root, given));
  if (rel === "" || rel.startsWith("..") || isAbsolute(rel))
    throw new UsageError(
      `--dir ${given} isn't a folder inside the repo (${root}).`,
    );
  return toPosix(rel);
}

/** Every .md file under `abs`, as paths relative to `root` with forward slashes, sorted. */
export function markdownFiles(root: string, abs: string): string[] {
  if (!existsSync(abs)) return [];
  const out: string[] = [];
  for (const e of readdirSync(abs, { withFileTypes: true })) {
    const p = join(abs, e.name);
    if (e.isDirectory()) out.push(...markdownFiles(root, p));
    else if (e.name.endsWith(".md")) out.push(toPosix(relative(root, p)));
  }
  return out.toSorted();
}

export const toPosix = (p: string): string => p.split(sep).join("/");

export const isDir = (p: string): boolean =>
  existsSync(p) && statSync(p).isDirectory();

/** Run git in `root`. Returns stdout, or null when git fails or isn't there. */
export function git(root: string, args: string[]): string | null {
  const r = spawnSync("git", ["-C", root, ...args], { encoding: "utf8" });
  return r.status === 0 ? r.stdout : null;
}

/**
 * `ref:./path`, which git reads relative to `root` (the folder git runs in) rather than the top of the
 * repository, so a cortex in a monorepo package is found on the ref too.
 */
const atRef = (ref: string, path: string) => `${ref}:./${path}`;

/** True when `ref` names a commit in the repo at `root`. */
export const refExists = (root: string, ref: string): boolean =>
  git(root, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]) !== null;

/** A file's text on `ref`, or null when it isn't there. */
export const showAtRef = (
  root: string,
  ref: string,
  path: string,
): string | null => git(root, ["show", atRef(ref, path)]);

/** The names of the entries in a folder on `ref`, or [] when it isn't there. */
export const listAtRef = (root: string, ref: string, dir: string): string[] =>
  (git(root, ["ls-tree", "--name-only", `${atRef(ref, dir)}/`]) ?? "")
    .split("\n")
    .filter(Boolean)
    .map((p) => p.split("/").pop()!);

/** owner/name from the origin remote, or null. */
export function originRepo(root: string): string | null {
  const url = git(root, ["remote", "get-url", "origin"])?.trim();
  const m = url?.match(/github\.com[:/]([^/]+)\/([^/]+?)(?:\.git)?\/?$/);
  return m ? `${m[1]}/${m[2]}` : null;
}

/** Today as YYYY-MM-DD, in local time. Tests pin it with CORTEX_TODAY. */
export function today(): string {
  if (process.env.CORTEX_TODAY) return process.env.CORTEX_TODAY;
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** True for a real YYYY-MM-DD calendar date (2026-02-30 isn't one). */
export function isDate(s: unknown): s is string {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
}

/**
 * The anchor GitHub gives a heading: lowercase, markup and punctuation dropped, spaces to hyphens.
 * Underscores inside a word stay (`foo_bar`); ones that mark emphasis (`_foo_`) go.
 */
export function headingSlug(heading: string): string {
  return heading
    .trim()
    .toLowerCase()
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[`*~]/g, "")
    .replace(/(?<![\p{L}\p{N}])_+|_+(?![\p{L}\p{N}])/gu, "")
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .replace(/\s/g, "-");
}

/** A file name slug: lowercase words joined by hyphens. */
export function slugify(title: string): string {
  return title
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
}
