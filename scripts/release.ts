// What the release workflow asks: what version is this, is this tag safe to release, and what are its release notes.
// Runs as plain `node scripts/release.ts`, so it uses only erasable TypeScript and Node's built-ins.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const USAGE = [
  "Usage: node scripts/release.ts <command>",
  "  version        print the version from package.json",
  "  check <tag>    fail unless the tag and CHANGELOG.md are ready to release",
  "  notes <tag>    print the changelog entry as GitHub release notes",
].join("\n");

// SemVer 2.0.0: no leading zeros in numbers, no empty prerelease or build identifiers.
const SEMVER =
  /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
const STABLE_TAG = /^v(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/;
const ENTRY_HEADING = /^### (\S+)(?: \((.*)\))?\s*$/;
const RELEASES_HEADING = /^## Releases\s*$/;
const ANY_HEADING = /^#{1,3}(?:\s|$)/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** A problem the release can't go past; the CLI prints it as `::error::` and exits 1. */
class ReleaseError extends Error {}

const fail = (message: string): never => {
  throw new ReleaseError(message);
};

const readPackage = (root: string): Record<string, unknown> => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  } catch (error) {
    return fail(`Can't read package.json: ${(error as Error).message}`);
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    fail("package.json isn't a JSON object.");
  }
  return parsed as Record<string, unknown>;
};

/** `package.json`'s version, which must be semver. */
export function releaseVersion(root: string): string {
  const { version } = readPackage(root);
  if (typeof version !== "string" || !SEMVER.test(version)) {
    fail(`package.json version "${String(version)}" is not semver.`);
  }
  return version as string;
}

/**
 * Returns a function that says whether a line is part of a fenced code block, fence lines included. A fence
 * closes only on a run of the same character, at least as long as the opener, with nothing after it.
 */
function fenceTracker(): (line: string) => boolean {
  let open: { char: string; length: number } | null = null;
  return (line) => {
    const match = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    const fence = match?.[1] ?? "";
    if (open) {
      if (
        fence[0] === open.char &&
        fence.length >= open.length &&
        !match?.[2]?.trim()
      ) {
        open = null;
      }
      return true;
    }
    if (fence && !(fence[0] === "`" && match?.[2]?.includes("`"))) {
      open = { char: fence[0] as string, length: fence.length };
      return true;
    }
    return false;
  };
}

export interface Entry {
  /** The heading's `(…)` text, such as a date or `unreleased`; empty if the heading has none. */
  note: string;
  /** The lines under the heading, up to the next heading of level 1 to 3, trimmed. */
  body: string;
}

/** The changelog entry for `version`, looked up under `## Releases`, or null if there's no heading for it. */
export function changelogEntry(root: string, version: string): Entry | null {
  const file = join(root, "CHANGELOG.md");
  if (!existsSync(file)) return null;
  let found: { note: string; lines: string[] } | null = null;
  let inReleases = false;
  let sawReleases = false;
  const inFence = fenceTracker();
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    if (!inFence(line) && ANY_HEADING.test(line)) {
      if (found) break;
      if (RELEASES_HEADING.test(line)) {
        inReleases = sawReleases = true;
        continue;
      }
      const heading = ENTRY_HEADING.exec(line);
      if (!line.startsWith("### ")) inReleases = false;
      else if (inReleases && heading?.[1] === version) {
        found = { note: heading[2] ?? "", lines: [] };
      }
      continue;
    }
    found?.lines.push(line);
  }
  if (!sawReleases) fail("CHANGELOG.md has no ## Releases section.");
  return found && { note: found.note, body: found.lines.join("\n").trim() };
}

/** Throws unless `tag` is a stable `v` plus the package version and the changelog has a dated, non-empty entry for it. */
export function check(root: string, tag: string): Entry {
  const version = releaseVersion(root);
  if (!STABLE_TAG.test(tag)) {
    fail(`Tag "${tag}" is not a stable release tag like v1.2.3.`);
  }
  if (tag !== `v${version}`) {
    fail(`Tag "${tag}" doesn't match package.json version ${version}.`);
  }
  const entry = changelogEntry(root, version);
  if (!entry) fail(`CHANGELOG.md has no entry for ${version}.`);
  const { note, body } = entry as Entry;
  if (note === "unreleased") {
    fail(`The CHANGELOG.md entry for ${version} is marked (unreleased).`);
  }
  if (!DATE.test(note)) {
    fail(
      `The CHANGELOG.md entry for ${version} has no date. Its heading should end with (YYYY-MM-DD).`,
    );
  }
  if (!body) fail(`The CHANGELOG.md entry for ${version} is empty.`);
  return entry as Entry;
}

const gitOut = (root: string, args: string[]): string | null => {
  try {
    return execFileSync("git", ["-C", root, ...args], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return null;
  }
};

/**
 * The nearest stable `vX.Y.Z` tag in the history before `tag`, or null if there's none or `root` isn't a git
 * repo. If `tag` doesn't exist yet (a dry run), it looks back from `HEAD`.
 */
export function previousTagOf(root: string, tag: string): string | null {
  if (!STABLE_TAG.test(tag)) return null;
  const exists = gitOut(root, [
    "rev-parse",
    "-q",
    "--verify",
    `refs/tags/${tag}`,
  ]);
  const from = exists ? `refs/tags/${tag}^` : "HEAD";
  const previous = gitOut(root, [
    "describe",
    "--tags",
    "--abbrev=0",
    "--match",
    "v*",
    "--exclude",
    "v*-*",
    from,
  ]);
  return previous && STABLE_TAG.test(previous) ? previous : null;
}

const isRelative = (target: string): boolean =>
  !/^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(target);

/** Turns `####` headings into `###`, and with a `repo` points relative links at the files at `tag`, leaving code fences alone. */
function retarget(body: string, repo: string | null, tag: string): string {
  const inFence = fenceTracker();
  return body
    .split("\n")
    .map((line) => {
      if (inFence(line)) return line;
      const heading = line.replace(/^####(?= )/, "###");
      if (!repo) return heading;
      return heading.replace(
        /\]\(([^)\s]+)((?:\s[^)]*)?)\)/g,
        (whole, target, rest) =>
          isRelative(target)
            ? `](https://github.com/${repo}/blob/${tag}/${target.replace(/^\.\//, "")}${rest})`
            : whole,
      );
    })
    .join("\n");
}

/** The `owner/name` that relative links point into: `GITHUB_REPOSITORY`, else the package.json repository. */
function repoOf(root: string, env: NodeJS.ProcessEnv): string | null {
  if (env.GITHUB_REPOSITORY) return env.GITHUB_REPOSITORY;
  const { repository } = readPackage(root) as {
    repository?: string | { url?: string };
  };
  const url = typeof repository === "string" ? repository : repository?.url;
  return (
    /github\.com[/:]([^/]+\/[^/]+?)(?:\.git)?$/.exec(url ?? "")?.[1] ?? null
  );
}

/** The changelog entry for `tag`, ready for a GitHub release page. Throws if the tag isn't ready to release. */
export function releaseNotes(
  root: string,
  tag: string,
  env: NodeJS.ProcessEnv = process.env,
): string {
  const { body } = check(root, tag);
  const repo = repoOf(root, env);
  const notes = retarget(body, repo, tag);
  const previous = env.GITHUB_REPOSITORY ? previousTagOf(root, tag) : null;
  if (!previous) return notes;
  return `${notes}\n\n**Full changelog**: https://github.com/${env.GITHUB_REPOSITORY}/compare/${previous}...${tag}`;
}

/** Runs one command and returns what it prints. Add a command here. */
export function run(
  root: string,
  args: string[],
  env: NodeJS.ProcessEnv = process.env,
): string {
  const [command, tag] = args;
  const needTag = (): string =>
    tag ?? fail(`"${command}" needs a tag, like v1.2.3.\n${USAGE}`);
  switch (command) {
    case "version":
      return releaseVersion(root);
    case "check":
      check(root, needTag());
      return `${needTag()} is ready to release.`;
    case "notes":
      return releaseNotes(root, needTag(), env);
    default:
      return fail(`Unknown command "${command ?? ""}".\n${USAGE}`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    console.log(run(process.cwd(), process.argv.slice(2)));
  } catch (error) {
    if (!(error instanceof ReleaseError)) throw error;
    console.error(`::error::${error.message}`);
    process.exit(1);
  }
}
