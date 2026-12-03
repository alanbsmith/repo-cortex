/** What a decision is: its file name, its number, its statuses. One place, so the checker and the writers agree. */

export const STATUSES = [
  "proposed",
  "accepted",
  "superseded",
  "rejected",
] as const;
export type Status = (typeof STATUSES)[number];
export const isStatus = (s: unknown): s is Status =>
  typeof s === "string" && (STATUSES as readonly string[]).includes(s);

/** `0007-use-pnpm.md`: four digits, a hyphen, a lowercase slug. */
const DECISION_FILE = /^(\d{4})-[a-z0-9][a-z0-9-]*\.md$/;

/** The decisions folder of a cortex, relative to the repo root. */
export const decisionsDir = (dir: string): string => `${dir}/decisions`;

/** True for a Markdown file in the decisions folder, other than its README. */
export const isDecisionPath = (dir: string, file: string): boolean =>
  file.startsWith(`${decisionsDir(dir)}/`) &&
  file.endsWith(".md") &&
  !file.endsWith("/README.md");

/** The four-digit number in a decision's file name, or null if the name doesn't follow the pattern. */
export const decisionNumber = (fileName: string): string | null =>
  fileName.match(DECISION_FILE)?.[1] ?? null;

/** A reference to a decision, like `4`, `"0004"` or `0004-old.md`, as its four-digit number. */
export function normalizeNumber(ref: unknown): string | null {
  const m = String(ref ?? "").match(/^\s*(\d{1,4})(?:\D|$)/);
  return m ? m[1]!.padStart(4, "0") : null;
}
