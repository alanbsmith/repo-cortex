/**
 * A small front matter reader and writer. Cortex files use a flat subset of YAML:
 * `key: value` lines, where a value may be a list like `[a, "b c"]`. Nothing nests, and there are no
 * comments: a `#` is part of the value, as in `summary: Spike #143 found...`.
 */

type FrontMatterValue = string | string[];
export type FrontMatter = Record<string, FrontMatterValue>;

export interface Parsed {
  /** Null when the file has no front matter block. */
  data: FrontMatter | null;
  body: string;
  /** The 1-based line the body starts on. */
  bodyLine: number;
}

const FENCE = /^---\s*$/;
const KEY_LINE = /^([A-Za-z][\w-]*):\s*(.*?)\s*$/;

/** Splits text into lines, CRLF or LF, and finds the closing --- of the front matter (null if there's no block). */
function block(text: string): { lines: string[]; end: number | null } {
  const lines = text.split(/\r?\n/);
  if (!FENCE.test(lines[0] ?? "")) return { lines, end: null };
  const end = lines.findIndex((l, i) => i > 0 && FENCE.test(l));
  return { lines, end: end === -1 ? null : end };
}

/** Split a Markdown file into its front matter and body. The body's lines are joined with LF. */
export function parse(text: string): Parsed {
  const { lines, end } = block(text);
  if (end === null) return { data: null, body: lines.join("\n"), bodyLine: 1 };
  const data: FrontMatter = {};
  for (const line of lines.slice(1, end)) {
    const m = line.match(KEY_LINE);
    if (m) data[m[1]!] = parseValue(m[2]!);
  }
  return { data, body: lines.slice(end + 1).join("\n"), bodyLine: end + 2 };
}

function parseValue(raw: string): FrontMatterValue {
  if (raw.startsWith("[") && raw.endsWith("]")) {
    try {
      const v: unknown = JSON.parse(raw);
      if (Array.isArray(v)) return v.map(String);
    } catch {
      // Not JSON: a YAML flow list with bare words, like [README.md, "Discussion #105"].
    }
    return splitList(raw.slice(1, -1));
  }
  return unquote(raw);
}

function splitList(inner: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quote = "";
  for (const ch of inner) {
    if (quote) {
      if (ch === quote) quote = "";
      else cur += ch;
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === ",") {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out.filter(Boolean);
}

function unquote(s: string): string {
  const q = s[0];
  return s.length >= 2 && (q === '"' || q === "'") && s.at(-1) === q
    ? s.slice(1, -1)
    : s;
}

const formatValue = (v: FrontMatterValue): string =>
  Array.isArray(v) ? `[${v.map((x) => JSON.stringify(x)).join(", ")}]` : v;

/**
 * Set keys in a file's front matter, keeping every other line (and its order, and the file's line
 * endings) as it was. New keys go at the end of the block. Throws when there's no front matter.
 */
export function setKeys(text: string, changes: FrontMatter): string {
  const { lines, end } = block(text);
  if (end === null)
    throw new Error("The file has no front matter between --- lines.");
  const remaining = new Map(Object.entries(changes));
  for (let i = 1; i < end; i++) {
    const key = lines[i]!.match(KEY_LINE)?.[1];
    const value = key === undefined ? undefined : remaining.get(key);
    if (key !== undefined && value !== undefined) {
      lines[i] = `${key}: ${formatValue(value)}`;
      remaining.delete(key);
    }
  }
  lines.splice(
    end,
    0,
    ...[...remaining].map(([k, v]) => `${k}: ${formatValue(v)}`),
  );
  return lines.join(text.includes("\r\n") ? "\r\n" : "\n");
}
