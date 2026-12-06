// What the release workflow asks: what version is this, is this tag safe to release, and what are its release notes.
// Runs as plain `node scripts/release.ts`, so it uses only erasable TypeScript and Node's built-ins.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const USAGE = [
  "Usage: node scripts/release.ts <command>",
  "  version        print the version from package.json",
  "  check <tag>    fail unless the tag and CHANGELOG.md are ready to release",
  "  tag-check <tag> <commit>",
  "                 print `missing` if the tag doesn't exist and `at-commit` if it already points at the commit; fail if it points elsewhere",
  "  notes <tag>    print the changelog entry as GitHub release notes",
  "  alpha-version  print the alpha version for HEAD, like 0.2.0-alpha.7; writes nothing",
  "  set-version <version>",
  "                 write the version into package.json. For the release job's working copy only: never commit it",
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
export function fenceTracker(): (line: string) => boolean {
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
 * Whether `tag` is free to create on `commit`: `missing` if there's no such tag, `at-commit` if it already points
 * at `commit` (a rerun). It throws if the tag is elsewhere, because a release tag is never moved.
 */
export function tagState(
  root: string,
  tag: string,
  commit: string,
): "missing" | "at-commit" {
  if (!STABLE_TAG.test(tag)) {
    fail(`Tag "${tag}" is not a stable release tag like v1.2.3.`);
  }
  const target = gitOut(root, [
    "rev-parse",
    "-q",
    "--verify",
    `${commit}^{commit}`,
  ]);
  if (!target) fail(`"${commit}" isn't a commit in this repository.`);
  const ref = `refs/tags/${tag}`;
  if (!gitOut(root, ["rev-parse", "-q", "--verify", ref])) return "missing";
  const current = gitOut(root, [
    "rev-parse",
    "-q",
    "--verify",
    `${ref}^{commit}`,
  ]);
  if (!current) {
    fail(`${tag} exists but doesn't point at a commit. A tag is never moved.`);
  }
  if (current === target) return "at-commit";
  return fail(
    `${tag} already exists and points at ${current}, not ${target}. A tag is never moved.`,
  );
}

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

const parseStable = (tag: string): [number, number, number] =>
  tag.slice(1).split(".").map(Number) as [number, number, number];

/** The highest stable `vX.Y.Z` tag reachable from `HEAD`, or null. Highest by version, not nearest in history. */
function newestStableTag(root: string): string | null {
  const tags = (gitOut(root, ["tag", "--merged", "HEAD", "--list", "v*"]) ?? "")
    .split("\n")
    .filter((tag) => STABLE_TAG.test(tag));
  tags.sort((a, b) => {
    const [x, y] = [parseStable(a), parseStable(b)];
    return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
  });
  return tags.at(-1) ?? null;
}

/**
 * The version of an alpha build of `HEAD`: the next minor after the newest stable tag, then `-alpha.N`. This is
 * a 0.x rule. Under 0.x a minor is where breaking changes go, so the next minor is the least the coming
 * release can be; after 1.0 a breaking change needs a major, and this rule must change.
 *
 * `N` counts commits since the `.0` tag of that minor, not since the newest tag, so merging a patch tag such as
 * v0.2.1 forward doesn't restart the count and repeat a published version. If that `.0` tag is missing or isn't
 * an ancestor of `HEAD`, it fails rather than count from another tag: counting from a patch tag can give two
 * different commits the same number, and a published alpha version must never repeat. `N` isn't zero-padded,
 * as SemVer forbids leading zeros.
 */
export function alphaVersion(root: string): string {
  const shallow = gitOut(root, ["rev-parse", "--is-shallow-repository"]);
  if (shallow === null) {
    fail("Can't compute the alpha version: this isn't a git repository.");
  }
  if (shallow !== "false") {
    fail(
      "Can't compute the alpha version: this is a shallow clone, which counts too few commits. Fetch the full history first.",
    );
  }
  const newest = newestStableTag(root);
  if (!newest) {
    return fail(
      "Can't compute the alpha version: no stable v* tag is reachable from HEAD.",
    );
  }
  const [major, minor] = parseStable(newest);
  const minorTag = `v${major}.${minor}.0`;
  const reachable =
    gitOut(root, [
      "merge-base",
      "--is-ancestor",
      `refs/tags/${minorTag}`,
      "HEAD",
    ]) !== null;
  if (!reachable) {
    fail(
      `Can't compute the alpha version: the newest stable tag is ${newest}, but ${minorTag} is missing or isn't an ancestor of HEAD. Fetch the tag or merge it in.`,
    );
  }
  const count = gitOut(root, [
    "rev-list",
    "--count",
    `refs/tags/${minorTag}..HEAD`,
  ]);
  if (count === null) return fail(`Can't count the commits since ${minorTag}.`);
  return `${major}.${minor + 1}.0-alpha.${count}`;
}

/** The `[start, end)` span of the top-level `"version"` string value in JSON `text`, or null if there isn't one. */
function versionSpan(text: string): [number, number] | null {
  let depth = 0;
  let key: string | null = null; // the last string at depth 1, if a `:` hasn't followed yet
  let wantValue = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i] as string;
    if (c === '"') {
      let end = i + 1;
      while (end < text.length && text[end] !== '"') {
        end += text[end] === "\\" ? 2 : 1;
      }
      if (wantValue) {
        return depth === 1 ? [i, end + 1] : null;
      }
      key = depth === 1 ? JSON.parse(text.slice(i, end + 1)) : null;
      i = end;
    } else if (c === "{" || c === "[") {
      if (wantValue) return null;
      depth++;
    } else if (c === "}" || c === "]") {
      depth--;
      key = null;
    } else if (c === ":") {
      wantValue = depth === 1 && key === "version";
      key = null;
    } else if (c === "," || /\S/.test(c)) {
      if (wantValue) return null;
      key = null;
    }
  }
  return null;
}

/** Rewrites only the top-level `"version"` value in `package.json`, keeping every other byte. */
export function setVersion(root: string, version: string): void {
  if (!SEMVER.test(version)) fail(`"${version}" is not semver.`);
  const file = join(root, "package.json");
  releaseVersion(root);
  const text = readFileSync(file, "utf8");
  const span = versionSpan(text);
  if (!span) fail("Can't find the version in package.json.");
  const [start, end] = span as [number, number];
  writeFileSync(file, `${text.slice(0, start)}"${version}"${text.slice(end)}`);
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
  const [command, tag, commit] = args;
  const needTag = (): string =>
    tag ?? fail(`"${command}" needs a tag, like v1.2.3.\n${USAGE}`);
  switch (command) {
    case "version":
      return releaseVersion(root);
    case "check":
      check(root, needTag());
      return `${needTag()} is ready to release.`;
    case "tag-check":
      return tagState(
        root,
        needTag(),
        commit ?? fail(`"tag-check" needs a commit.\n${USAGE}`),
      );
    case "notes":
      return releaseNotes(root, needTag(), env);
    case "alpha-version":
      return alphaVersion(root);
    case "set-version":
      setVersion(root, tag ?? fail(`"set-version" needs a version.\n${USAGE}`));
      return `Set package.json version to ${tag}.`;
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
