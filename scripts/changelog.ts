/**
 * Writes a release's changelog entry from the pull requests merged since the previous release, grouped by
 * each PR's `## Release Category` and listed with its `## Release Notes`. The entry goes into CHANGELOG.md,
 * where you read it, fix it and commit it in the release PR. Tested in test/changelog.test.ts.
 *
 *   node scripts/changelog.ts [--write] [--from <ref>] [--to <ref>] [--date YYYY-MM-DD]
 *
 * Without `--write` it prints the entry. With it, the entry for package.json's version replaces an
 * `(unreleased)` entry or is added above the newest one; an entry that already has a date is left alone.
 * `--from` defaults to the newest stable `v*` tag before `--to`, and `--to` to HEAD. Needs the GitHub CLI
 * (`gh`), signed in or with GH_TOKEN set.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CATEGORY_NAMES } from "./conventions.ts";
import { fenceTracker } from "./release.ts";
import { isBot, normalizeCategory, parseBody, parseTitle } from "./pr.ts";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const pad = (n: number) => String(n).padStart(2, "0");
const isHeading = (l: string) => /^#{1,3}(?:\s|$)/.test(l);
const USAGE =
  "Usage: changelog.ts [--write] [--from <ref>] [--to <ref>] [--date YYYY-MM-DD]";

export interface MergedPr {
  number: number;
  title: string;
  body: string | null;
  url: string;
  author: string;
}

const DEPENDENCIES = "Dependencies";
const OTHER = "Other";

/** Which heading a PR sits under: its category, Dependencies for bots and `deps` scopes, else Other. */
export function categoryOf(pr: MergedPr): string {
  const fromBody = normalizeCategory(parseBody(pr.body).category);
  if (fromBody) return fromBody;
  if (isBot(pr.author) || parseTitle(pr.title)?.scope === "deps")
    return DEPENDENCIES;
  return OTHER;
}

const indent = (text: string) =>
  text
    .split("\n")
    .map((l) => (l.trim() ? `  ${l}` : ""))
    .join("\n");

/** `- feat(cli): Add a flag ([#12](url), [@alan](https://github.com/alan))`, then its notes. */
function entryLine(pr: MergedPr): string {
  const who = pr.author.replace(/^app\//, "").replace(/\[bot\]$/, "");
  return `- ${pr.title} ([#${pr.number}](${pr.url}), [@${who}](https://github.com/${who}))`;
}

function entry(pr: MergedPr): string {
  const line = entryLine(pr);
  const notes = parseBody(pr.body).notes;
  return notes ? `${line}\n${indent(notes)}` : line;
}

/** The entry's body: a Breaking changes section, then one `####` section per category, in a fixed order. */
export function renderPrs(prs: MergedPr[]): string {
  const sorted = prs.toSorted((a, b) => a.number - b.number);
  const sections: string[] = [];

  const breaking = sorted.filter(
    (pr) => parseTitle(pr.title)?.breaking || parseBody(pr.body).breaking,
  );
  if (breaking.length) {
    const items = breaking.map((pr) => {
      const what = parseBody(pr.body).breaking;
      const line = entryLine(pr);
      return what ? `${line}\n${indent(what)}` : line;
    });
    sections.push(`#### Breaking changes\n\n${items.join("\n")}`);
  }

  for (const heading of [...CATEGORY_NAMES, DEPENDENCIES, OTHER]) {
    const inCategory = sorted.filter((pr) => categoryOf(pr) === heading);
    if (inCategory.length)
      sections.push(`#### ${heading}\n\n${inCategory.map(entry).join("\n")}`);
  }
  return sections.join("\n\n");
}

/**
 * Puts `### version (date)` and `body` into the changelog's `## Releases` section: in place of an
 * `(unreleased)` entry for the version, or above the newest entry. Throws if the version already has a
 * dated entry, since that one may have been edited by hand.
 */
export function insertEntry(
  changelog: string,
  version: string,
  date: string,
  body: string,
): string {
  const lines = changelog.split("\n");
  // Headings count only outside code fences, as release.ts reads them.
  const inFence = fenceTracker();
  const fenced = lines.map((l) => inFence(l));
  const find = (test: (l: string) => boolean, from: number, to: number) =>
    lines.findIndex((l, i) => i > from && i < to && !fenced[i] && test(l));
  const section = find((l) => /^## Releases\s*$/.test(l), -1, lines.length);
  if (section < 0)
    throw new Error('CHANGELOG.md has no "## Releases" section.');
  const next = find((l) => l.startsWith("## "), section, lines.length);
  const sectionEnd = next < 0 ? lines.length : next;

  const existing = find(
    (l) => l.startsWith("### ") && l.split(" ")[1] === version,
    section,
    sectionEnd,
  );
  const block = [`### ${version} (${date})`, "", ...body.split("\n"), ""];
  if (existing >= 0) {
    if (lines[existing]!.trimEnd() !== `### ${version} (unreleased)`) {
      throw new Error(
        `CHANGELOG.md already has a dated entry for ${version}. Edit it by hand, or delete it to generate it again.`,
      );
    }
    let end = find(isHeading, existing, sectionEnd);
    if (end < 0) end = sectionEnd;
    lines.splice(existing, end - existing, ...block);
  } else {
    let at = find((l) => l.startsWith("### "), section, sectionEnd);
    if (at < 0) at = sectionEnd;
    lines.splice(at, 0, ...block);
  }
  return lines.join("\n");
}

function run(cmd: string, args: string[]): string {
  return execFileSync(cmd, args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

function requireCommit(ref: string): void {
  try {
    run("git", ["rev-parse", "--verify", `${ref}^{commit}`]);
  } catch {
    throw new Error(
      `"${ref}" is not a commit, branch or tag in this repository.`,
    );
  }
}

/** The newest stable `v*` tag before `to`, or undefined if there is none (the first release). */
function previousTag(to: string): string | undefined {
  try {
    return (
      run("git", [
        "describe",
        "--tags",
        "--abbrev=0",
        "--match",
        "v*",
        "--exclude",
        "v*-*",
        `${to}^`,
      ]) || undefined
    );
  } catch {
    return undefined;
  }
}

interface ApiPr {
  number: number;
  title: string;
  body: string | null;
  html_url: string;
  merged_at: string | null;
  user: { login: string };
  head?: { ref: string; repo?: { full_name: string } | null };
  base?: { ref: string; repo?: { full_name: string } | null };
}

/** What `mergedPrs` reads from outside, so a test can stub both: the commits in a range, and the PRs GitHub ties to one. */
export interface PrSources {
  commits(from: string, to: string): string[];
  pullsOf(sha: string): ApiPr[];
}

const realSources: PrSources = {
  commits: (from, to) =>
    run("git", ["log", "--format=%H", `${from}..${to}`])
      .split("\n")
      .filter(Boolean),
  pullsOf: (sha) =>
    (
      JSON.parse(
        run("gh", [
          "api",
          "--paginate",
          "--slurp",
          `repos/{owner}/{repo}/commits/${sha}/pulls`,
        ]),
      ) as ApiPr[][]
    ).flat(),
};

/**
 * The pull requests merged in `from..to`, found through the GitHub API. It walks every commit in the range,
 * not just the first-parent line: after an integration branch is merged into main, the first-parent line is
 * one merge commit, and the PRs that landed on the branch are on the second parent. PRs are deduplicated by
 * number. That costs one API call per commit.
 *
 * `/commits/{sha}/pulls` also returns the PR whose branch contains the commit, so the umbrella PR that
 * merges an integration branch into main comes back for every commit it carries, next to the small PR that
 * put the commit on that branch. An umbrella PR is dropped when another PR in the range was merged into its
 * head branch, since its changes are listed through those PRs. A stable release from `prerelease/alpha` is
 * opened from a throwaway branch at the same commit (CONTRIBUTING.md), so no PR merged into its head: a PR
 * from this repo's `merge/prerelease-alpha-into-main` or `merge/prerelease-alpha-into-main-<sha>` is dropped
 * too.
 */
export function mergedPrs(
  from: string,
  to: string,
  sources: PrSources = realSources,
): MergedPr[] {
  const byNumber = new Map<number, ApiPr>();
  for (const sha of sources.commits(from, to)) {
    for (const pr of sources.pullsOf(sha)) {
      if (pr.merged_at) byNumber.set(pr.number, pr);
    }
  }
  // A branch is its repository and its name: a fork's `main` isn't this repo's `main`.
  const branch = (b: ApiPr["head"]) =>
    b ? `${b.repo?.full_name ?? ""}:${b.ref}` : undefined;
  const bases = new Set([...byNumber.values()].map((pr) => branch(pr.base)));
  const release = (pr: ApiPr) =>
    /^merge\/prerelease-alpha-into-main(-[0-9a-f]+)?$/.test(
      pr.head?.ref ?? "",
    ) && pr.head?.repo?.full_name === pr.base?.repo?.full_name;
  return [...byNumber.values()]
    .filter(
      (pr) => !(pr.head?.repo && (bases.has(branch(pr.head)) || release(pr))),
    )
    .map((pr) => ({
      number: pr.number,
      title: pr.title,
      body: pr.body,
      url: pr.html_url,
      author: pr.user.login,
    }));
}

function main(argv: string[]): void {
  let to = "HEAD";
  let from: string | undefined;
  const now = new Date();
  let date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  let write = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    const value = () => {
      const v = argv[++i];
      if (v === undefined) throw new Error(`${arg} needs a value. ${USAGE}`);
      return v;
    };
    if (arg === "--write") write = true;
    else if (arg === "--from") from = value();
    else if (arg === "--to") to = value();
    else if (arg === "--date") date = value();
    else throw new Error(`Unknown argument "${arg}". ${USAGE}`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date))
    throw new Error(`The date must look like 2030-01-31, not "${date}".`);
  for (const ref of from === undefined ? [to] : [from, to]) requireCommit(ref);
  from ??= previousTag(to);
  if (!from) {
    console.log(
      "There is no earlier v* tag, so there is nothing to generate. Write the first release's entry by hand, or pass --from <ref>.",
    );
    return;
  }
  const body = renderPrs(mergedPrs(from, to));
  if (!body) {
    console.log(
      `No pull requests were merged between ${from} and ${to}, so there is nothing to generate.`,
    );
    return;
  }

  const version = (
    JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")) as {
      version: string;
    }
  ).version;
  if (!write) {
    process.stdout.write(`### ${version} (${date})\n\n${body}\n`);
    return;
  }
  const file = join(ROOT, "CHANGELOG.md");
  writeFileSync(
    file,
    insertEntry(readFileSync(file, "utf8"), version, date, body),
  );
  console.log(
    `Wrote the ${version} entry to CHANGELOG.md, from ${from} to ${to}. Read it, fix it, and commit it.`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    console.error(`::error::${(e as Error).message}`);
    process.exit(1);
  }
}
