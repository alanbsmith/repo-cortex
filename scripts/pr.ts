/**
 * Reads a pull request's title and body, which follow .github/pull_request_template.md. Used by
 * scripts/changelog.ts, and tested in test/changelog.test.ts.
 *
 * The title itself is checked by commitlint (commitlint.config.js); this file only splits it.
 */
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

const EMPTY = /^(none|n\/a|-)\.?$/i;

/** Reads the template's sections out of a PR body. Missing sections are absent from `sections`. */
export function parseBody(body: string | null | undefined): Body {
  const text = (body ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/<!--[\s\S]*?-->/g, "");
  const sections = new Map<string, string>();
  let current: string | undefined;
  let lines: string[] = [];
  const flush = () => {
    if (current !== undefined)
      sections.set(current.toLowerCase(), lines.join("\n").trim());
  };
  let fence: { char: string; length: number } | undefined;
  for (const line of text.split("\n")) {
    const f = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (f) {
      const run = f[1]!;
      if (!fence) fence = { char: run[0]!, length: run.length };
      else if (
        run[0] === fence.char &&
        run.length >= fence.length &&
        !f[2]!.trim()
      )
        fence = undefined;
    }
    const h = fence || f ? null : /^## +(.+?)\s*#*\s*$/.exec(line);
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
