/**
 * Reads a pull request's title and body, which follow .github/pull_request_template.md. scripts/changelog.ts
 * reads them to write the changelog, and `node scripts/pr.ts check` (the `PR description` job in
 * .github/workflows/pr.yml) checks that the body has what the changelog needs. Tested in
 * test/changelog.test.ts and test/pr.test.ts.
 *
 * The title itself is checked by commitlint (commitlint.config.js); this file only splits it.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { fenceTracker } from "./release.ts";
import { CATEGORY_NAMES, type Category } from "./conventions.ts";

export interface Title {
  type: string;
  scope?: string;
  breaking: boolean;
  subject: string;
}

/** Splits a Conventional Commit header, or returns undefined if it isn't one. */
export function parseTitle(title: string): Title | undefined {
  const m = /^(\w+)(?:\(([^)]+)\))?(!)?: (.+)$/.exec(title.trim());
  if (!m) return undefined;
  return { type: m[1]!, scope: m[2], breaking: m[3] === "!", subject: m[4]! };
}

export interface Body {
  /** The text under each `## ` heading, without HTML comments, keyed by the lowercased heading. */
  sections: Map<string, string>;
  category?: string;
  notes: string;
  breaking: string;
}

/** A placeholder for "nothing", alone or as a single bullet: `None`, `n/a`, `-`, `- None`, `* N/A`. */
const EMPTY = /^(?:[-*+]\s+)?(none|n\/a|-)\.?$/i;

const CODE_SPAN = /(`+)(?!`)[^\n]*?(?<!`)\1(?!`)/g;

/** Strips the comments from lines outside a code fence. Returns the text and whether an unclosed `<!--` cut it short. */
function stripOutside(text: string): { text: string; cut: boolean } {
  // Inline code spans keep a literal `<!--`; hide them behind placeholders while the comments go.
  const spans: string[] = [];
  let out = text.replace(CODE_SPAN, (m) => `\uE000${spans.push(m) - 1}\uE001`);
  // One pass can leave a new `<!--` behind (`<!<!-- x -->-- y`), so repeat until nothing changes.
  for (let prev = ""; prev !== out;) {
    prev = out;
    out = out.replace(/<!--[\s\S]*?-->/g, "");
  }
  const open = out.indexOf("<!--");
  if (open >= 0) out = out.slice(0, open);
  out = out.replace(/\uE000(\d+)\uE001/g, (_, n) => spans[Number(n)]!);
  return { text: out, cut: open >= 0 };
}

/**
 * Removes HTML comments, except inside code fences and inline code, which GitHub shows as written. A
 * `<!--` with no `-->` hides the rest of the body on GitHub, so outside a fence it and what follows go too.
 * A comment that holds a fence line (`<!--\n```\n-->`) isn't recognized: the fence opens and the comment stays.
 */
function stripComments(text: string): string {
  const inFence = fenceTracker();
  const chunks: { fenced: boolean; lines: string[] }[] = [];
  for (const line of text.split("\n")) {
    const fenced = inFence(line);
    const last = chunks.at(-1);
    if (last?.fenced === fenced) last.lines.push(line);
    else chunks.push({ fenced, lines: [line] });
  }
  const kept: string[] = [];
  for (const chunk of chunks) {
    const joined = chunk.lines.join("\n");
    if (chunk.fenced) {
      kept.push(joined);
      continue;
    }
    const { text: stripped, cut } = stripOutside(joined);
    kept.push(stripped);
    if (cut) break;
  }
  return kept.join("\n");
}

/** Reads the template's sections out of a PR body. Missing sections are absent from `sections`. */
export function parseBody(body: string | null | undefined): Body {
  const text = stripComments((body ?? "").replace(/\r\n/g, "\n"));
  const sections = new Map<string, string>();
  let current: string | undefined;
  let lines: string[] = [];
  const flush = () => {
    if (current !== undefined)
      sections.set(current.toLowerCase(), lines.join("\n").trim());
  };
  const inFence = fenceTracker();
  for (const line of text.split("\n")) {
    const h = inFence(line) ? null : /^## +(.+?)\s*#*\s*$/.exec(line);
    if (h) {
      flush();
      current = h[1]!;
      lines = [];
    } else if (current !== undefined) {
      lines.push(line);
    }
  }
  flush();
  const value = (name: string) => {
    const v = sections.get(name) ?? "";
    return EMPTY.test(v) ? "" : v;
  };
  const firstLine =
    (sections.get("release category") ?? "")
      .split("\n")
      .find((l) => l.trim()) ?? "";
  const picked = firstLine
    .replace(/^[-*]\s+/, "")
    .replace(/[`*_]/g, "")
    .trim();
  const category = picked && !EMPTY.test(picked) ? picked : undefined;
  return {
    sections,
    category,
    notes: value("release notes"),
    breaking: value("breaking changes"),
  };
}

/** The category's canonical name, matched without regard to case, or undefined if it isn't one. */
export function normalizeCategory(
  raw: string | undefined,
): Category | undefined {
  if (!raw) return undefined;
  return CATEGORY_NAMES.find((c) => c.toLowerCase() === raw.toLowerCase());
}

/** Bots (Dependabot) open PRs without the template. */
export function isBot(login: string | undefined): boolean {
  return !!login && (login.endsWith("[bot]") || login.startsWith("app/"));
}

/** The types whose changes users see, so their notes can't be `None`. */
const NOTED_TYPES = new Set(["feat", "fix", "perf"]);

export interface PrInput {
  title: string;
  body: string | null | undefined;
  /** The login of the PR's author. */
  author?: string;
}

/**
 * What is wrong with a PR's description, one message each; empty if it is fine. Only what the changelog
 * reads is checked: the title's format is commitlint's job. A bot's PR passes without checks.
 */
export function checkPr({ title, body, author }: PrInput): string[] {
  if (isBot(author)) return [];
  const { sections, category, notes, breaking } = parseBody(body);
  const parsed = parseTitle(title);
  const problems: string[] = [];

  if (!category) {
    problems.push(
      `Pick a release category under "## Release Category": ${CATEGORY_NAMES.join(", ")}.`,
    );
  } else if (!normalizeCategory(category)) {
    problems.push(
      `"${category}" isn't a release category. Use one of ${CATEGORY_NAMES.join(", ")}.`,
    );
  }

  const isBreaking = !!parsed?.breaking || !!breaking;
  // `None` counts as filled in; a blank or missing section doesn't.
  if (!sections.get("release notes")) {
    problems.push(
      'Fill in "## Release Notes", or write "None" if users need to know nothing.',
    );
  }
  const needsNotes = isBreaking || NOTED_TYPES.has(parsed?.type ?? "");
  if (needsNotes && sections.get("release notes") && !notes) {
    const why = isBreaking ? "a breaking" : `a ${parsed?.type}`;
    problems.push(
      `Write release notes under "## Release Notes": this is ${why} change, so users should be told. "None" is only for other PRs.`,
    );
  }

  if (parsed?.breaking && !breaking) {
    problems.push(
      'The title has "!", so say what breaks and how to upgrade under "## Breaking Changes".',
    );
  } else if (breaking && !parsed?.breaking) {
    problems.push(
      'A "## Breaking Changes" section is filled in, so mark the title with "!" after the type or scope. If nothing breaks, empty the section.',
    );
  }
  return problems;
}

/** Escapes a message for a GitHub Actions workflow command. */
function escapeCommand(text: string): string {
  return text.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
}

/** Reads the pull request event at `$GITHUB_EVENT_PATH` and prints one `::error` per problem. */
function main(args: string[]): number {
  if (args[0] !== "check") {
    console.error("Usage: node scripts/pr.ts check");
    return 2;
  }
  const path = process.env.GITHUB_EVENT_PATH;
  if (!path) {
    console.error(
      "GITHUB_EVENT_PATH isn't set. Run this from a pull_request workflow.",
    );
    return 2;
  }
  const event = JSON.parse(readFileSync(path, "utf8"));
  const pr = event.pull_request;
  if (!pr) {
    console.error(
      "The event has no pull_request. Run this from a pull_request workflow.",
    );
    return 2;
  }
  const problems = checkPr({
    title: pr.title ?? "",
    body: pr.body,
    author: pr.user?.login,
  });
  for (const problem of problems)
    console.log(`::error title=PR description::${escapeCommand(problem)}`);
  if (problems.length === 0) console.log("The PR description is fine.");
  return problems.length === 0 ? 0 : 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
