/**
 * The cortex check: the rules every cortex follows, whatever the repo. It checks shape and
 * freshness, not truth. A repo can add its own checks beside it (its commands, its docs).
 *
 * Errors fail the check (exit 1). Warnings are reported and don't, unless --strict, which fails on
 * every warning marked fixable. Some warnings can't be fixed without breaking the cortex's own rules
 * (a decision's text never changes, so a path that moved in one stays), so they are `fixable: false`.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, normalize, sep } from "node:path";
import { type Parsed, parse } from "./frontmatter.ts";
import {
  STATUSES,
  decisionNumber,
  decisionsDir,
  isDecisionPath,
  isStatus,
  normalizeNumber,
} from "./decision-model.ts";
import {
  git,
  headingSlug,
  isDate,
  isDir,
  listAtRef,
  markdownFiles,
  refExists,
  showAtRef,
  today as todayFn,
} from "./repo.ts";

const MILESTONE_SECTIONS = ["Why", "Why now", "Done when", "Log"];

type ProblemKind =
  | "structure"
  | "front-matter"
  | "decision"
  | "status"
  | "immutable"
  | "main-ref"
  | "link"
  | "path"
  | "unfinished"
  | "index"
  | "stale"
  | "open-question"
  | "milestone";

export interface Problem {
  file: string;
  /** 1-based; 0 when the problem is about the file as a whole. */
  line: number;
  kind: ProblemKind;
  severity: "error" | "warning";
  message: string;
  /** False when the cortex's rules forbid the fix or it may be fine as it is. `--strict` doesn't fail on these. */
  fixable?: false;
}

export interface CheckOptions {
  root: string;
  dir: string;
  /** The ref that counts as merged. Default: origin/main. */
  mainRef?: string;
  /** Warn when now.md is this many days older than the last commit. Default: 21. */
  staleDays?: number;
  today?: string;
}

interface FileInfo extends Parsed {
  /** The whole file, with LF line endings. */
  text: string;
}

interface Context {
  root: string;
  dir: string;
  mainRef: string;
  /** False when the main ref doesn't resolve, so nothing counts as merged. */
  hasMain: boolean;
  /**
   * Where HEAD left the main ref (their merge base), or null when there is none. A decision this branch hasn't
   * changed since then isn't compared with the main ref: a branch that is only behind it edited nothing.
   */
  base: string | null;
  staleDays: number;
  today: string;
  files: string[];
  anchors: Map<string, Set<string>>;
  add: (p: Omit<Problem, "line" | "severity"> & Partial<Problem>) => void;
}

/** How to report something stale in a file: an error in a living file, an unfixable warning in a decision. */
const staleIn = (decision: boolean): Pick<Problem, "severity" | "fixable"> =>
  decision ? { severity: "warning", fixable: false } : { severity: "error" };

/**
 * The decisions that are history: superseded by a decision that was accepted (and may since have been
 * superseded itself). What still holds is in that decision, which is checked on its own, so a replaced
 * decision's paths and its links outside the cortex aren't expected to exist any more. While the
 * replacement is only proposed, the old decision still stands and is checked as before.
 */
function replacedDecisions(
  dir: string,
  parsed: Map<string, FileInfo>,
): Set<string> {
  const status = new Map<string, unknown>(); // number -> status
  for (const [file, info] of parsed) {
    const number = isDecisionPath(dir, file)
      ? decisionNumber(file.split("/").pop()!)
      : undefined;
    if (number) status.set(number, info.data?.status);
  }
  const replaced = new Set<string>();
  for (const [file, info] of parsed) {
    if (!isDecisionPath(dir, file) || info.data?.status !== "superseded")
      continue;
    const by = normalizeNumber(info.data["superseded-by"]);
    const next = by ? status.get(by) : undefined;
    if (next === "accepted" || next === "superseded") replaced.add(file);
  }
  return replaced;
}

/** Read a file as text with LF line endings, so CRLF checkouts behave the same. */
const readText = (path: string) =>
  readFileSync(path, "utf8").replace(/\r\n/g, "\n");

export function check({
  root,
  dir,
  mainRef = "origin/main",
  staleDays = 21,
  today = todayFn(),
}: CheckOptions): { problems: Problem[]; files: string[] } {
  const problems: Problem[] = [];
  const add: Context["add"] = (p) =>
    problems.push({ line: 0, severity: "error", ...p });
  const abs = join(root, dir);
  if (!existsSync(join(abs, "README.md"))) {
    add({
      file: `${dir}/README.md`,
      kind: "structure",
      message: `No cortex here: ${dir}/README.md is missing. Run \`repo-cortex init\` to start one, or pass --dir.`,
    });
    return { problems, files: [] };
  }

  for (const required of ["now.md", "open-questions.md"])
    if (!existsSync(join(abs, required)))
      add({
        file: `${dir}/${required}`,
        kind: "structure",
        message: `${required} is missing. Every cortex has one.`,
      });
  if (!isDir(join(root, decisionsDir(dir))))
    add({
      file: `${decisionsDir(dir)}/`,
      kind: "structure",
      message:
        "decisions/ is missing. Every cortex has one, even if it holds a single decision.",
    });

  const files = markdownFiles(root, abs);
  const ctx: Context = {
    root,
    dir,
    mainRef,
    hasMain: refExists(root, mainRef),
    base: git(root, ["merge-base", mainRef, "HEAD"])?.trim() || null,
    staleDays,
    today,
    files,
    anchors: new Map(),
    add,
  };
  const decisions = new Map<string, string>(); // number -> file
  const parsed = new Map<string, FileInfo>();

  for (const file of files) {
    const text = readText(join(root, file));
    parsed.set(file, { text, ...parse(text) });
  }
  const history = replacedDecisions(dir, parsed);

  for (const file of files) {
    const info = parsed.get(file)!;
    const { text } = info;
    const decision = isDecisionPath(dir, file);
    checkFrontMatter(ctx, file, info, decision);
    checkLinks(ctx, file, text, decision, history.has(file));
    if (!history.has(file)) checkPaths(ctx, file, text, decision);
    checkTodos(ctx, file, text);
    if (!decision) continue;
    const number = decisionNumber(file.split("/").pop()!);
    if (!number)
      add({
        file,
        kind: "decision",
        message:
          "A decision's file name is a four-digit number and a slug, like 0007-use-pnpm.md.",
      });
    else if (decisions.has(number))
      add({
        file,
        kind: "decision",
        message: `Decision number ${number} is also used by ${decisions.get(number)}.`,
      });
    else decisions.set(number, file);
  }

  for (const [number, file] of decisions)
    checkDecision(ctx, file, number, parsed, decisions);
  checkMergedDecisions(ctx, decisions);
  checkIndex(ctx, abs);
  checkNow(ctx, parsed.get(`${dir}/now.md`));
  checkOpenQuestions(ctx, parsed.get(`${dir}/open-questions.md`));
  for (const file of files.filter(
    (f) => f.startsWith(`${dir}/milestones/`) && !f.endsWith("/README.md"),
  ))
    checkMilestone(ctx, file, parsed.get(file)!);

  problems.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
  return { problems, files };
}

/**
 * Lines outside fenced code blocks, with their 1-based numbers. A fence closes only on the same character
 * repeated at least as many times as it opened with, so a ```` block can show a ``` example.
 */
function proseLines(text: string): { t: string; line: number }[] {
  const out: { t: string; line: number }[] = [];
  let open: { ch: string; len: number } | null = null;
  text.split("\n").forEach((t, i) => {
    const fence = t.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (!open && fence) {
      open = { ch: fence[1]![0]!, len: fence[1]!.length };
      return;
    }
    if (open) {
      if (
        fence &&
        fence[1]![0] === open.ch &&
        fence[1]!.length >= open.len &&
        !fence[2]!.trim()
      )
        open = null;
      return;
    }
    out.push({ t, line: i + 1 });
  });
  return out;
}

/** `<target>` to `target`: angle brackets let a link target hold spaces and parentheses. */
const unwrap = (s: string) => s.replace(/^<(.*)>$/, "$1");

/** A link's target, from an inline link `[x](target)`, `[x](<target>)`, or a reference definition `[x]: target`. */
function links(text: string): { target: string; line: number }[] {
  const out: { target: string; line: number }[] = [];
  for (const { t, line } of proseLines(text)) {
    const def = t.match(/^ {0,3}\[[^\]]+\]:\s*(<[^>]*>|\S+)/);
    if (def) {
      out.push({ target: unwrap(def[1]!), line });
      continue;
    }
    for (const m of t
      .replace(/`[^`]*`/g, "")
      .matchAll(
        /\[[^\]]*\]\((<[^>]*>|(?:[^()\s]|\([^()\s]*\))+)(?:\s+"[^"]*")?\)/g,
      ))
      out.push({ target: unwrap(m[1]!), line });
  }
  return out;
}

function checkFrontMatter(
  ctx: Context,
  file: string,
  info: FileInfo,
  decision: boolean,
): void {
  const data = info.data;
  const fail = (message: string, severity: Problem["severity"] = "error") =>
    ctx.add({ file, line: 1, kind: "front-matter", severity, message });
  if (!data) {
    fail(
      "No front matter. Every file starts with `summary:` and `updated:` between --- lines.",
    );
    return;
  }
  if (!data.summary)
    fail(
      "No `summary:`. One line, so a session can choose this file without opening it.",
    );
  const updated = data.updated;
  if (!updated) fail("No `updated:` date (YYYY-MM-DD).");
  else if (!isDate(updated))
    fail(`\`updated: ${updated}\` isn't a real YYYY-MM-DD date.`);
  else if (updated > ctx.today)
    fail(`\`updated: ${updated}\` is in the future.`, "warning");
  if (!decision) return;
  const { status, date } = data;
  if (!status) fail(`No \`status:\`. One of ${STATUSES.join(", ")}.`);
  else if (!isStatus(status))
    fail(`\`status: ${status}\` isn't one of ${STATUSES.join(", ")}.`);
  if (!date) fail("No `date:`, the day it was decided.");
  else if (!isDate(date))
    fail(`\`date: ${date}\` isn't a real YYYY-MM-DD date.`);
  if (data.redacted !== undefined && !isDate(data.redacted))
    fail(`\`redacted: ${data.redacted}\` isn't a real YYYY-MM-DD date.`);
  // Only a decision that hasn't merged yet can still gain a decided-by; a merged one's front matter is settled.
  if (!data["decided-by"] && !isMerged(ctx, file))
    fail(
      "No `decided-by:`. Say who chose (`owner`, `owner, on a recommendation`, a name), so a reader knows whose reason it is.",
      "warning",
    );
}

const isMerged = (ctx: Context, file: string) =>
  ctx.hasMain && showAtRef(ctx.root, ctx.mainRef, file) !== null;

function checkDecision(
  ctx: Context,
  file: string,
  number: string,
  parsed: Map<string, FileInfo>,
  decisions: Map<string, string>,
): void {
  const info = parsed.get(file)!;
  const data = info.data ?? {};
  const fail = (p: Partial<Problem> & Pick<Problem, "message">) =>
    ctx.add({ file, line: 1, kind: "decision", ...p });
  const find = (ref: unknown) => {
    const n = normalizeNumber(ref);
    return n ? decisions.get(n) : undefined;
  };
  const supersedes = (f: string) =>
    [parsed.get(f)?.data?.supersedes ?? []].flat().map(normalizeNumber);

  // superseded-by points forward; the decision it names must point back with supersedes.
  const by = data["superseded-by"];
  if (data.status === "superseded") {
    if (!by)
      fail({
        message:
          "Superseded, but no `superseded-by:` names the decision that replaced it.",
      });
    else if (!find(by))
      fail({
        message: `\`superseded-by: "${by}"\` doesn't match a decision in this cortex.`,
      });
    else if (!supersedes(find(by)!).includes(number))
      fail({
        file: find(by)!,
        message: `${file} says this decision superseded it, so add \`supersedes: "${number}"\` here.`,
      });
  } else if (by)
    fail({
      message: `Has \`superseded-by:\` but \`status: ${data.status}\`. Set \`status: superseded\`.`,
    });

  // supersedes points back. Once this decision is accepted, the old one must say it was replaced; while it's
  // proposed the old one stands; if it was rejected, the old one must not say it was replaced by this one.
  for (const ref of [data.supersedes ?? []].flat()) {
    const old = find(ref);
    if (!old) {
      fail({
        message: `\`supersedes: "${ref}"\` doesn't match a decision in this cortex.`,
      });
      continue;
    }
    const oldData = parsed.get(old)?.data ?? {};
    const markedByThis =
      oldData.status === "superseded" &&
      normalizeNumber(oldData["superseded-by"]) === number;
    if (data.status === "accepted" && !markedByThis)
      fail({
        file: old,
        message: `${file} replaced this decision, so set \`status: superseded\` and \`superseded-by: "${number}"\` here.`,
      });
    if (data.status === "rejected" && markedByThis)
      fail({
        file: old,
        message: `${file} was rejected, so this decision stands: set its \`status:\` back and remove \`superseded-by:\`.`,
      });
  }

  // A merged decision's text can't change, so its shape warnings can't be acted on there.
  const settled = isMerged(ctx, file) ? { fixable: false as const } : {};
  const h1 = info.body.match(/^#\s+(.*)$/m)?.[1];
  if (h1 === undefined)
    fail({
      line: info.bodyLine,
      severity: "warning",
      ...settled,
      message: `No title. Start the body with \`# ${number}: <what was decided>\`.`,
    });
  else if (!h1.startsWith(`${number}:`))
    fail({
      line: info.bodyLine,
      severity: "warning",
      ...settled,
      message: `The title should start with "${number}:", so a quoted title names its decision.`,
    });
  for (const label of ["Decision", "Why"])
    if (!new RegExp(`\\*\\*${label}[^*]*:\\*\\*`).test(info.body))
      fail({
        line: info.bodyLine,
        severity: "warning",
        ...settled,
        message: `No **${label}:** paragraph.`,
      });

  // Against the main branch: a merged decision is never proposed, and its text never changes.
  if (!ctx.hasMain) return;
  const onMain = showAtRef(ctx.root, ctx.mainRef, file);
  if (onMain === null) return;
  const mainData = parse(onMain);
  if (data.status === "proposed" && mainData.data?.status === "proposed")
    fail({
      kind: "status",
      severity: "warning",
      message: `Still \`status: proposed\` on ${ctx.mainRef}. The owner accepts or rejects each decision before it merges; set the status here.`,
    });
  // A branch that only lags the main ref (an alpha release waiting its turn, a PR that hasn't caught up) didn't
  // edit a decision it hasn't changed since the merge base, even if the main ref has since.
  const atBase = ctx.base === null ? null : showAtRef(ctx.root, ctx.base, file);
  if (atBase !== null && atBase.replace(/\r\n/g, "\n") === info.text) return;
  const before = words(mainData.body);
  const after = words(info.body);
  const bodyChanged = before.join(" ") !== after.join(" ");
  const summaryChanged = data.summary !== mainData.data?.summary;
  // Removing something that could be used against the repo, such as a credential detail, is the one change of
  // meaning allowed. It's recorded with a new `redacted:` date, later than any earlier one, and leaves the status
  // alone. The check can't tell a redaction from a rewrite, so it says so, for whoever reviews the change.
  const redacted = data.redacted;
  const earlier = mainData.data?.redacted;
  if (
    (bodyChanged || summaryChanged) &&
    isDate(redacted) &&
    (!isDate(earlier) || redacted > earlier) &&
    data.status === mainData.data?.status
  ) {
    fail({
      line: info.bodyLine,
      kind: "immutable",
      severity: "warning",
      fixable: false,
      message: `Redaction declared on ${redacted}: the text changed since ${ctx.mainRef}. Review the change: it may only remove something that could be used against the repo.`,
    });
    return;
  }
  if (!bodyChanged) return;
  const typo = looksLikeTypoFix(before, after);
  fail({
    line: info.bodyLine,
    kind: "immutable",
    severity: "warning",
    ...(typo ? { fixable: false as const } : {}),
    message: typo
      ? `A small edit to the text since ${ctx.mainRef}. Fine if it fixes a typo; a change of meaning is a new decision with \`supersedes:\`.`
      : `The text changed since ${ctx.mainRef}. A decision's text is never edited except to fix a typo, or to remove a security exposure with a new \`redacted:\` date; record a change of mind as a new decision with \`supersedes:\`.`,
  });
}

/** Words, so reflowing a paragraph doesn't count as an edit. */
const words = (s: string) => s.split(/\s+/).filter(Boolean);

/** True when two texts differ in one short run of at most two words, by at most three characters. */
function looksLikeTypoFix(a: string[], b: string[]): boolean {
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }
  const midA = a.slice(start, endA);
  const midB = b.slice(start, endB);
  if (midA.length > 2 || midB.length > 2) return false;
  return editDistance(midA.join(" "), midB.join(" ")) <= 3;
}

function editDistance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++)
      cur[j] = Math.min(
        prev[j]! + 1,
        cur[j - 1]! + 1,
        prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    prev = cur;
  }
  return prev[b.length]!;
}

/** Decisions on the main ref that are gone here, and a notice when there's no main ref to compare with. */
function checkMergedDecisions(
  ctx: Context,
  decisions: Map<string, string>,
): void {
  const folder = decisionsDir(ctx.dir);
  if (!ctx.hasMain) {
    if (decisions.size && git(ctx.root, ["rev-parse", "--git-dir"]) !== null)
      ctx.add({
        file: `${folder}/`,
        kind: "main-ref",
        severity: "warning",
        fixable: false,
        message: `${ctx.mainRef} isn't in this repo, so decisions weren't compared with the merged ones (edited text, proposed on main). Pass --main-ref, or in CI check out with \`fetch-depth: 0\`.`,
      });
    return;
  }
  const here = new Set([...decisions.values()].map((f) => f.split("/").pop()));
  // The branch deleted or renamed a decision if it had it at the merge base, or deleted it in a commit since
  // (merges included), or has it in HEAD but not in the working tree. One main added later, which the branch
  // never had, hasn't reached it yet. The history is read only once a decision on main is missing here.
  const atBase =
    ctx.base === null ? null : new Set(listAtRef(ctx.root, ctx.base, folder));
  let removed: Set<string> | undefined;
  const removedHere = () =>
    (removed ??= new Set([
      ...(ctx.base === null
        ? []
        : (
            git(ctx.root, [
              "-c",
              "core.quotePath=false",
              "log",
              "-m",
              "--format=",
              "--name-only",
              "--no-renames",
              "--diff-filter=D",
              `${ctx.base}..HEAD`,
              "--",
              `./${folder}`,
            ]) ?? ""
          )
            .split("\n")
            .filter(Boolean)
            .map((p) => p.split("/").pop()!)),
      ...listAtRef(ctx.root, "HEAD", folder),
    ]));
  for (const name of listAtRef(ctx.root, ctx.mainRef, folder)) {
    if (
      decisionNumber(name) &&
      !here.has(name) &&
      (!atBase || atBase.has(name) || removedHere().has(name))
    )
      ctx.add({
        file: `${folder}/${name}`,
        kind: "immutable",
        severity: "warning",
        message: `This decision is on ${ctx.mainRef} but was deleted or renamed. A decision is never removed; restore it, and record a change of mind as a new decision with \`supersedes:\`.`,
      });
  }
}

/** Where a link points, or null for a link outside the repo (http:, mailto: and the like). */
function resolveLink(root: string, file: string, path: string): string | null {
  if (/^[a-z][a-z0-9+.-]*:/i.test(path)) return null;
  let decoded = path;
  try {
    decoded = decodeURI(path);
  } catch {
    // A bare % that isn't an escape: use the path as written.
  }
  if (!decoded) return join(root, file);
  return decoded.startsWith("/")
    ? normalize(join(root, decoded))
    : normalize(join(dirname(join(root, file)), decoded));
}

function checkLinks(
  ctx: Context,
  file: string,
  text: string,
  decision: boolean,
  history: boolean,
): void {
  const cortex = join(ctx.root, ctx.dir) + sep;
  for (const { target, line } of links(text)) {
    const [path = "", anchor] = target.split("#");
    const resolved = resolveLink(ctx.root, file, path);
    if (resolved === null || (history && !resolved.startsWith(cortex)))
      continue;
    if (!existsSync(resolved))
      ctx.add({
        file,
        line,
        kind: "link",
        ...staleIn(decision),
        message: `The link to ${target} goes nowhere.`,
      });
    else if (
      anchor &&
      resolved.endsWith(".md") &&
      !anchorsOf(ctx, resolved).has(anchor)
    )
      ctx.add({
        file,
        line,
        kind: "link",
        ...staleIn(decision),
        message: `${path || file.split("/").pop()} has no heading for #${anchor}.`,
      });
  }
}

function anchorsOf(ctx: Context, absFile: string): Set<string> {
  const cached = ctx.anchors.get(absFile);
  if (cached) return cached;
  const seen = new Map<string, number>();
  const set = new Set<string>();
  for (const { t } of proseLines(readText(absFile))) {
    const h = t.match(/^#{1,6}\s+(.*?)\s*#*\s*$/)?.[1];
    if (h === undefined) continue;
    const base = headingSlug(h);
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    set.add(n ? `${base}-${n}` : base);
  }
  ctx.anchors.set(absFile, set);
  return set;
}

/**
 * Backticked repo paths, like `src/cli.ts` or `docs/guides/`. A span counts as a path only when it has
 * no spaces, has a slash, and its first segment is a real top-level entry, so `owner/name` and
 * `origin/main` are left alone. Globs and placeholders (`*`, `<name>`, `{a,b}`) are skipped. The cost:
 * a path whose whole top-level folder was removed isn't caught.
 */
function checkPaths(
  ctx: Context,
  file: string,
  text: string,
  decision: boolean,
): void {
  for (const { t, line } of proseLines(text)) {
    for (const m of t.matchAll(/`([^`\s]+)`/g)) {
      const raw = m[1]!;
      if (
        !raw.includes("/") ||
        /[*<>{}$|]/.test(raw) ||
        /^[a-z]+:\/\//i.test(raw) ||
        raw.startsWith("@")
      )
        continue;
      const span = raw
        .replace(/^\.?\//, "")
        .replace(/(?::\d+(?:-\d+)?|#.*)$/, "");
      const first = span.split("/")[0];
      if (!first || first === ".." || !existsSync(join(ctx.root, first)))
        continue;
      if (!existsSync(join(ctx.root, span)))
        ctx.add({
          file,
          line,
          kind: "path",
          ...staleIn(decision),
          message: `\`${raw}\` doesn't exist.${decision ? " Leave the decision's text alone; if it matters, say what moved in a new decision." : ""}`,
        });
    }
  }
}

/** A scaffold marker left behind. A mention in code (`TODO(cortex)`) is prose about the marker, not one. */
function checkTodos(ctx: Context, file: string, text: string): void {
  for (const { t, line } of proseLines(text))
    if (/TODO\(cortex\)/.test(t.replace(/`[^`]*`/g, "")))
      ctx.add({
        file,
        line,
        kind: "unfinished",
        severity: "warning",
        message: "A TODO(cortex) marker from the scaffold is still here.",
      });
}

/** README.md links every top-level file and folder, so a session can find everything from it. */
function checkIndex(ctx: Context, abs: string): void {
  const readme = `${ctx.dir}/README.md`;
  const targets = links(readText(join(ctx.root, readme))).map(({ target }) =>
    target.split("#")[0]!.replace(/^\.\//, "").replace(/\/$/, ""),
  );
  const top = new Set<string>();
  for (const f of ctx.files) {
    const rel = f.slice(ctx.dir.length + 1);
    if (rel === "README.md") continue;
    const [head = rel, ...rest] = rel.split("/");
    top.add(rest.length ? head : rel);
  }
  for (const entry of top)
    if (!targets.some((t) => t === entry || t.startsWith(`${entry}/`)))
      ctx.add({
        file: readme,
        kind: "index",
        message: `${entry}${isDir(join(abs, entry)) ? "/" : ""} isn't linked from the README. List every file and folder there, so a session can find it.`,
      });
}

function checkNow(ctx: Context, info: FileInfo | undefined): void {
  const updated = info?.data?.updated;
  if (!isDate(updated)) return;
  // Measure against the last commit, so a quiet repo doesn't nag; without git, against today.
  const last =
    git(ctx.root, ["log", "-1", "--format=%cs"])?.trim() || ctx.today;
  const days = Math.round(
    (Date.parse(last) - Date.parse(updated)) / 86_400_000,
  );
  if (days > ctx.staleDays)
    ctx.add({
      file: `${ctx.dir}/now.md`,
      line: 1,
      kind: "stale",
      severity: "warning",
      message: `Updated ${updated}, ${days} days before the last commit. Check that the focus hasn't moved, then rewrite it or bump \`updated:\`.`,
    });
}

function checkOpenQuestions(ctx: Context, info: FileInfo | undefined): void {
  if (!info) return;
  let current: { title: string; line: number; body: string } | null = null;
  const flush = () => {
    if (current && !/reopen when/i.test(current.body))
      ctx.add({
        file: `${ctx.dir}/open-questions.md`,
        line: current.line,
        kind: "open-question",
        severity: "warning",
        message: `"${current.title}" doesn't say what would reopen it ("Reopen when:").`,
      });
  };
  for (const { t, line } of proseLines(info.text)) {
    const h = t.match(/^##\s+(.*)$/)?.[1];
    if (h !== undefined) {
      flush();
      current = { title: h, line, body: "" };
    } else if (current) current.body += `${t}\n`;
  }
  flush();
}

function checkMilestone(ctx: Context, file: string, info: FileInfo): void {
  if (!info.data || info.data.layout === "free") return;
  const headings = new Set(
    proseLines(info.text).flatMap(
      ({ t }) => t.match(/^##\s+(.*?)\s*$/)?.[1] ?? [],
    ),
  );
  const missing = MILESTONE_SECTIONS.filter((s) => !headings.has(s));
  if (missing.length)
    ctx.add({
      file,
      line: info.bodyLine,
      kind: "milestone",
      severity: "warning",
      message: `No ${missing.map((s) => `"## ${s}"`).join(", ")} section. Add ${missing.length > 1 ? "them" : "it"}, or set \`layout: free\` for a file with its own layout.`,
    });
}

/** True when the problems should fail the run: any error, or with `strict`, any fixable warning. */
export const fails = (problems: Problem[], strict = false): boolean =>
  problems.some(
    (p) => p.severity === "error" || (strict && p.fixable !== false),
  );

export function format(problems: Problem[]): string {
  if (!problems.length) return "No problems found.";
  const lines = problems.map(
    (p) =>
      `${p.file}${p.line ? `:${p.line}` : ""}  ${p.severity}${p.fixable === false ? " (info)" : ""}  [${p.kind}] ${p.message}`,
  );
  const errors = problems.filter((p) => p.severity === "error").length;
  const warnings = problems.length - errors;
  lines.push(
    "",
    `${errors} error${errors === 1 ? "" : "s"}, ${warnings} warning${warnings === 1 ? "" : "s"}.`,
  );
  return lines.join("\n");
}
