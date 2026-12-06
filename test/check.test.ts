import { rmSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { type Problem, check, fails } from "../src/check.ts";
import { newDecision } from "../src/decision.ts";
import { commit, decision, git, makeRepo, read, write } from "./helpers.ts";

const D1 = "cortex/decisions/0001-keep-a-cortex.md";
const run = (root: string) =>
  check({ root, dir: "cortex", mainRef: "main" }).problems;
const kinds = (problems: Problem[], severity?: Problem["severity"]) =>
  problems
    .filter((p) => !severity || p.severity === severity)
    .map((p) => `${p.kind}:${p.file}`);
const messages = (root: string, severity: Problem["severity"] = "error") =>
  run(root)
    .filter((p) => p.severity === severity)
    .map((p) => p.message);
const append = (root: string, file: string, text: string) =>
  write(root, file, read(root, file) + text);

describe("a scaffold", () => {
  test("passes with no problems once it's filled in", () => {
    expect(run(makeRepo())).toEqual([]);
  });

  test("warns about TODO markers, but not about one named in code", () => {
    const root = makeRepo();
    append(
      root,
      "cortex/now.md",
      "\nTODO(cortex): fill in\n\nThe `TODO(cortex)` marker, by name.\n",
    );
    const problems = run(root);
    expect(kinds(problems)).toEqual(["unfinished:cortex/now.md"]);
    expect(problems[0]?.severity).toBe("warning");
  });

  test("with CRLF line endings passes the same", () => {
    const root = makeRepo({ git: false });
    for (const f of ["cortex/now.md", "cortex/glossary.md", D1])
      write(root, f, read(root, f).replace(/\n/g, "\r\n"));
    expect(run(root)).toEqual([]);
  });
});

describe("structure and front matter", () => {
  test("missing required files are errors", () => {
    const root = makeRepo({ git: false });
    rmSync(join(root, "cortex/now.md"));
    rmSync(join(root, "cortex/decisions"), { recursive: true });
    expect(kinds(run(root), "error")).toEqual(
      expect.arrayContaining([
        "structure:cortex/now.md",
        "structure:cortex/decisions/",
      ]),
    );
  });

  test("no cortex at all is one clear error", () => {
    const { problems } = check({
      root: "/nonexistent-repo-cortex-root",
      dir: "cortex",
    });
    expect(problems).toHaveLength(1);
    expect(problems[0]?.message).toMatch(/repo-cortex init/);
  });

  test("a file with no front matter is an error", () => {
    const root = makeRepo({ git: false });
    write(root, "cortex/glossary.md", "# Glossary\n");
    expect(messages(root)).toContain(
      "No front matter. Every file starts with `summary:` and `updated:` between --- lines.",
    );
  });

  test("updated: missing, not a date, not a real date, or in the future", () => {
    const root = makeRepo({ git: false });
    write(root, "cortex/glossary.md", "---\nsummary: g\n---\n# G\n");
    write(
      root,
      "cortex/now.md",
      "---\nsummary: n\nupdated: 12/1/2026\n---\n# N\n",
    );
    write(
      root,
      "cortex/open-questions.md",
      "---\nsummary: o\nupdated: 2026-02-30\n---\n# O\n",
    );
    write(
      root,
      "cortex/milestones/README.md",
      "---\nsummary: m\nupdated: 2027-01-01\n---\n# M\n",
    );
    const errs = messages(root);
    expect(errs).toContain("No `updated:` date (YYYY-MM-DD).");
    expect(errs).toContain(
      "`updated: 12/1/2026` isn't a real YYYY-MM-DD date.",
    );
    expect(errs).toContain(
      "`updated: 2026-02-30` isn't a real YYYY-MM-DD date.",
    );
    expect(messages(root, "warning")).toContain(
      "`updated: 2027-01-01` is in the future.",
    );
  });

  test("a decision needs a known status and a real date, and gets a warning without decided-by", () => {
    const root = makeRepo({ git: false });
    write(
      root,
      "cortex/decisions/0002-a.md",
      decision("0002", { status: "maybe" }),
    );
    write(root, "cortex/decisions/0003-b.md", decision("0003", { status: "" }));
    write(root, "cortex/decisions/0004-c.md", decision("0004", { date: "" }));
    write(
      root,
      "cortex/decisions/0005-d.md",
      decision("0005", { date: "2020-13-45" }),
    );
    write(
      root,
      "cortex/decisions/0006-e.md",
      decision("0006", { "decided-by": "" }),
    );
    const errs = messages(root);
    expect(errs.some((m) => m.startsWith("`status: maybe`"))).toBe(true);
    expect(errs.some((m) => m.startsWith("No `status:`"))).toBe(true);
    expect(errs).toContain("No `date:`, the day it was decided.");
    expect(errs).toContain("`date: 2020-13-45` isn't a real YYYY-MM-DD date.");
    expect(
      run(root).some(
        (p) =>
          p.file.endsWith("0006-e.md") &&
          p.message.startsWith("No `decided-by:`"),
      ),
    ).toBe(true);
  });
});

describe("links, paths and the index", () => {
  test("a broken link or moved path is an error in a living file and an info warning in a decision", () => {
    const root = makeRepo({ git: false });
    append(
      root,
      "cortex/now.md",
      "\nSee [gone](gone.md), [anchor](open-questions.md#nope), `src/moved.js`, and `origin/main` (not a path).\n",
    );
    append(root, D1, "\nOld [link](gone.md) and `src/old.js`.\n");
    const problems = run(root);
    expect(kinds(problems, "error").toSorted()).toEqual([
      "link:cortex/now.md",
      "link:cortex/now.md",
      "path:cortex/now.md",
    ]);
    const warnings = problems.filter((p) => p.severity === "warning");
    expect(kinds(warnings).toSorted()).toEqual([`link:${D1}`, `path:${D1}`]);
    expect(warnings.every((p) => p.fixable === false)).toBe(true);
    expect(fails(warnings, true)).toBe(false);
  });

  test("a superseded decision's moved paths and outside links aren't reported, but its links inside the cortex are", () => {
    const root = makeRepo({ git: false });
    write(
      root,
      "cortex/decisions/0002-a.md",
      decision("0002", { supersedes: '"0001"' }),
    );
    write(
      root,
      D1,
      read(root, D1).replace(
        "status: accepted",
        'status: superseded\nsuperseded-by: "0002"',
      ),
    );
    append(
      root,
      D1,
      "\nOld `src/old.js`, [code](../../src/old.js) and [a decision](0009-gone.md).\n",
    );
    expect(run(root).map((p) => `${p.kind}: ${p.message}`)).toEqual([
      "link: The link to 0009-gone.md goes nowhere.",
    ]);

    // While the replacement is only proposed, the old decision still stands, so its paths are checked.
    write(
      root,
      "cortex/decisions/0002-a.md",
      decision("0002", { supersedes: '"0001"', status: "proposed" }),
    );
    expect(kinds(run(root), "warning")).toEqual(
      expect.arrayContaining([`link:${D1}`, `path:${D1}`]),
    );
  });

  test("valid Markdown links resolve: anchors with underscores, root-relative, angle brackets, parentheses; a % doesn't crash", () => {
    const root = makeRepo({ git: false });
    write(
      root,
      "cortex/a_(b).md",
      "---\nsummary: x\nupdated: 2026-12-01\n---\n# A\n",
    );
    append(root, "cortex/README.md", "\n[a](<a_(b).md>)\n");
    append(
      root,
      "cortex/open-questions.md",
      "\n## The foo_bar option\n\n- **Reopen when:** never.\n",
    );
    append(
      root,
      "cortex/now.md",
      [
        "",
        "[q](open-questions.md#scale)",
        "[u](open-questions.md#the-foo_bar-option)",
        "[root](/CLAUDE.md)",
        "[angle](<glossary.md>)",
        "[paren](a_(b).md)",
        "",
      ].join("\n"),
    );
    expect(run(root)).toEqual([]);
    append(root, "cortex/now.md", "\n[pct](100%.md)\n");
    expect(messages(root)).toEqual(["The link to 100%.md goes nowhere."]);
  });

  test("reference-style links are checked, and count for the index", () => {
    const root = makeRepo({ git: false });
    write(
      root,
      "cortex/roadmap.md",
      "---\nsummary: r\nupdated: 2026-12-01\n---\n# R\n",
    );
    append(
      root,
      "cortex/README.md",
      "\nSee the [roadmap].\n\n[roadmap]: roadmap.md\n",
    );
    expect(run(root)).toEqual([]);
    append(root, "cortex/now.md", "\n[x][gone]\n\n[gone]: gone.md\n");
    expect(kinds(run(root))).toEqual(["link:cortex/now.md"]);
  });

  test("a longer fence holds a shorter one, and nothing inside is checked", () => {
    const root = makeRepo({ git: false });
    append(
      root,
      "cortex/now.md",
      "\n````markdown\n```\nnot a fence end\n```\n[gone](gone.md)\n````\n",
    );
    expect(run(root)).toEqual([]);
  });

  test("a file the README doesn't link is an error", () => {
    const root = makeRepo({ git: false });
    write(
      root,
      "cortex/roadmap.md",
      "---\nsummary: r\nupdated: 2026-12-01\n---\n# R\n",
    );
    expect(kinds(run(root))).toEqual(["index:cortex/README.md"]);
  });
});

describe("decisions", () => {
  test("file names: duplicate numbers and bad names are errors", () => {
    const root = makeRepo({ git: false });
    write(root, "cortex/decisions/0001-again.md", read(root, D1));
    write(root, "cortex/decisions/Use-Pnpm.md", read(root, D1));
    const errs = messages(root);
    expect(errs.some((m) => m.includes("also used by"))).toBe(true);
    expect(errs.some((m) => m.includes("four-digit number"))).toBe(true);
  });

  test("title and body: a missing or misnumbered title, and missing Decision or Why", () => {
    const root = makeRepo({ git: false });
    write(
      root,
      "cortex/decisions/0002-a.md",
      decision("0002").replace("# 0002: X", "# X"),
    );
    write(
      root,
      "cortex/decisions/0003-b.md",
      decision("0003").replace("# 0003: X\n", ""),
    );
    write(
      root,
      "cortex/decisions/0004-c.md",
      decision("0004", {}, "Some text.\n"),
    );
    const warns = messages(root, "warning");
    expect(warns).toContain(
      'The title should start with "0002:", so a quoted title names its decision.',
    );
    expect(warns).toContain(
      "No title. Start the body with `# 0003: <what was decided>`.",
    );
    expect(warns).toContain("No **Decision:** paragraph.");
    expect(warns).toContain("No **Why:** paragraph.");
  });

  test("supersession errors: no superseded-by, a missing target, a wrong status, an unknown supersedes", () => {
    const root = makeRepo({ git: false });
    write(
      root,
      "cortex/decisions/0002-a.md",
      decision("0002", { status: "superseded" }),
    );
    write(
      root,
      "cortex/decisions/0003-b.md",
      decision("0003", { status: "superseded", "superseded-by": '"0099"' }),
    );
    write(
      root,
      "cortex/decisions/0004-c.md",
      decision("0004", { "superseded-by": '"0001"' }),
    );
    write(
      root,
      "cortex/decisions/0005-d.md",
      decision("0005", { status: "proposed", supersedes: '"0077"' }),
    );
    const errs = messages(root);
    expect(errs).toContain(
      "Superseded, but no `superseded-by:` names the decision that replaced it.",
    );
    expect(errs).toContain(
      '`superseded-by: "0099"` doesn\'t match a decision in this cortex.',
    );
    expect(errs).toContain(
      "Has `superseded-by:` but `status: accepted`. Set `status: superseded`.",
    );
    expect(errs).toContain(
      '`supersedes: "0077"` doesn\'t match a decision in this cortex.',
    );
  });

  test("superseded-by needs the back reference, and an accepted supersedes needs the forward one", () => {
    const root = makeRepo({ git: false });
    write(root, "cortex/decisions/0002-a.md", decision("0002"));
    write(
      root,
      D1,
      read(root, D1).replace(
        "status: accepted",
        'status: superseded\nsuperseded-by: "0002"',
      ),
    );
    expect(kinds(run(root), "error")).toEqual([
      "decision:cortex/decisions/0002-a.md",
    ]);
    write(
      root,
      "cortex/decisions/0002-a.md",
      decision("0002", { supersedes: '"0001"' }),
    );
    expect(run(root)).toEqual([]);
    write(
      root,
      D1,
      read(root, D1).replace(
        'status: superseded\nsuperseded-by: "0002"',
        "status: accepted",
      ),
    );
    expect(kinds(run(root), "error")).toEqual([`decision:${D1}`]);
  });

  test("a proposed replacement leaves the old decision standing; a rejected one must not retire it", () => {
    const root = makeRepo({ git: false });
    write(
      root,
      "cortex/decisions/0002-a.md",
      decision("0002", { status: "proposed", supersedes: '"0001"' }),
    );
    expect(run(root)).toEqual([]);
    write(
      root,
      "cortex/decisions/0002-a.md",
      decision("0002", { status: "rejected", supersedes: '"0001"' }),
    );
    write(
      root,
      D1,
      read(root, D1).replace(
        "status: accepted",
        'status: superseded\nsuperseded-by: "0002"',
      ),
    );
    expect(
      messages(root).some((m) =>
        m.includes("was rejected, so this decision stands"),
      ),
    ).toBe(true);
  });
});

describe("against main", () => {
  test("a big edit fails --strict; a typo fix is info; a merged proposed decision is a warning", () => {
    const root = makeRepo();
    newDecision({
      root,
      dir: "cortex",
      title: "Try a thing",
      decidedBy: "owner",
      date: "2026-12-01",
    });
    commit(root);
    write(
      root,
      D1,
      read(root, D1).replace(
        "**Why:** a fresh",
        "**Why:** an old and quite different",
      ),
    );
    let problems = run(root);
    expect(kinds(problems, "warning")).toContain(`immutable:${D1}`);
    expect(kinds(problems, "warning")).toContain(
      "status:cortex/decisions/0002-try-a-thing.md",
    );
    expect(
      problems.find((p) => p.kind === "immutable")?.fixable,
    ).toBeUndefined();

    write(
      root,
      D1,
      read(root, D1).replace("an old and quite different", "a frseh"),
    );
    problems = run(root).filter((p) => p.kind === "immutable");
    expect(problems).toHaveLength(1);
    expect(problems[0]?.fixable).toBe(false);
  });

  test("a redaction with a new redacted: date is info; a later edit without a new date still warns", () => {
    const root = makeRepo();
    newDecision({
      root,
      dir: "cortex",
      title: "Try a thing",
      decidedBy: "owner",
      date: "2026-12-01",
    });
    commit(root);
    const redact = (text: string, date: string) =>
      write(
        root,
        D1,
        read(root, D1)
          .replace(/^redacted: .*\n/m, "")
          .replace("status:", `redacted: "${date}"\nstatus:`)
          .replace(/\*\*Why:\*\* .*/, `**Why:** ${text}`),
      );
    redact("a reason with the sensitive part removed entirely", "2026-12-02");
    let problems = run(root).filter((p) => p.kind === "immutable");
    expect(problems).toHaveLength(1);
    expect(problems[0]?.fixable).toBe(false);
    expect(problems[0]?.message).toContain("Redaction declared on 2026-12-02");

    commit(root);
    redact("a completely different reason, edited again later", "2026-12-02");
    problems = run(root).filter((p) => p.kind === "immutable");
    expect(problems[0]?.fixable).toBeUndefined();

    redact("a completely different reason, edited again later", "2026-12-03");
    const immutable = () => run(root).find((p) => p.kind === "immutable");
    expect(immutable()?.fixable).toBe(false);
    expect(immutable()?.message).toContain("Review the change");

    // An older date, or a status change in the same edit, isn't a redaction.
    redact("a completely different reason, edited again later", "2026-12-01");
    expect(immutable()?.fixable).toBeUndefined();
    redact("a completely different reason, edited again later", "2026-12-03");
    write(
      root,
      D1,
      read(root, D1).replace("status: accepted", "status: rejected"),
    );
    expect(immutable()?.fixable).toBeUndefined();
    write(
      root,
      D1,
      read(root, D1).replace("status: rejected", "status: accepted"),
    );

    // A redaction of the summary alone is reported too.
    redact("a reason with the sensitive part removed entirely", "2026-12-03");
    write(
      root,
      D1,
      read(root, D1).replace(/^summary: .*$/m, "summary: A neutral summary."),
    );
    expect(immutable()?.message).toContain("Redaction declared on 2026-12-03");

    redact("anything", "December");
    expect(messages(root).some((m) => m.includes("`redacted: December`"))).toBe(
      true,
    );
  });

  test("a branch that only lags main isn't blamed for decisions main changed or added since", () => {
    const root = makeRepo();
    git(root, ["checkout", "-q", "-b", "alpha"]);
    git(root, ["checkout", "-q", "main"]);
    write(
      root,
      D1,
      read(root, D1).replace("**Why:** a fresh", "**Why:** a rewritten"),
    );
    newDecision({
      root,
      dir: "cortex",
      title: "Try a thing",
      decidedBy: "owner",
      date: "2026-12-01",
      status: "accepted",
    });
    commit(root, "main moves on");
    git(root, ["checkout", "-q", "alpha"]);
    expect(run(root).filter((p) => p.kind === "immutable")).toEqual([]);

    // An edit the branch makes itself is still compared with main, and so is a decision it deleted.
    write(
      root,
      D1,
      read(root, D1).replace("**Why:** a fresh", "**Why:** a different"),
    );
    commit(root, "alpha edits a merged decision");
    expect(kinds(run(root), "warning")).toContain(`immutable:${D1}`);
    write(root, D1, read(root, D1).replace("a different", "a fresh"));
    commit(root, "alpha restores it");
    git(root, ["rm", "-q", D1]);
    expect(
      run(root).some(
        (p) =>
          p.kind === "immutable" && p.message.includes("deleted or renamed"),
      ),
    ).toBe(true);
    git(root, ["reset", "-q", "--hard"]);

    // The branch's own 0002 isn't a rename of the 0002 main added later, and main's renames aren't the branch's.
    newDecision({
      root,
      dir: "cortex",
      title: "Log more",
      decidedBy: "owner",
      date: "2026-12-01",
      status: "accepted",
    });
    expect(run(root).filter((p) => p.kind === "immutable")).toEqual([]);
    git(root, ["reset", "-q", "--hard"]);
    git(root, ["clean", "-qfd"]);
    git(root, ["checkout", "-q", "main"]);
    git(root, ["mv", D1, "cortex/decisions/0001-keep-the-why.md"]);
    commit(root, "main renames 0001");
    git(root, ["checkout", "-q", "alpha"]);
    expect(run(root).filter((p) => p.kind === "immutable")).toEqual([]);

    // A decision main added later counts once it reaches the branch: renaming a cherry-picked one is caught.
    const D2 = "cortex/decisions/0002-try-a-thing.md";
    git(root, ["checkout", "-q", "main", "--", D2]);
    commit(root, "alpha picks up 0002");
    git(root, ["mv", D2, "cortex/decisions/0002-try-another-thing.md"]);
    expect(
      run(root).some(
        (p) =>
          p.kind === "immutable" &&
          p.file === D2 &&
          p.message.includes("deleted or renamed"),
      ),
    ).toBe(true);
    // And so is deleting it in a commit.
    commit(root, "alpha renames 0002");
    git(root, ["rm", "-q", "cortex/decisions/0002-try-another-thing.md"]);
    commit(root, "alpha deletes it");
    expect(run(root).some((p) => p.kind === "immutable" && p.file === D2)).toBe(
      true,
    );
  });

  test("a decision a branch's merge commit removed still counts as deleted", () => {
    const root = makeRepo();
    git(root, ["checkout", "-q", "-b", "alpha"]);
    git(root, ["checkout", "-q", "main"]);
    newDecision({
      root,
      dir: "cortex",
      title: "Try a thing",
      decidedBy: "owner",
      date: "2026-12-01",
      status: "accepted",
    });
    commit(root, "main adds 0002");
    const D2 = "cortex/decisions/0002-try-a-thing.md";
    git(root, ["checkout", "-q", "alpha"]);
    git(root, ["checkout", "-q", "main", "--", D2]);
    commit(root, "alpha picks up 0002");
    git(root, ["checkout", "-q", "-b", "side"]);
    write(root, "src/side.js", "");
    commit(root, "side work");
    git(root, ["checkout", "-q", "alpha"]);
    git(root, ["merge", "-q", "--no-ff", "--no-commit", "side"]);
    git(root, ["rm", "-q", D2]);
    commit(root, "merge side, dropping 0002");
    expect(run(root).some((p) => p.kind === "immutable" && p.file === D2)).toBe(
      true,
    );
  });

  test("shape warnings on a merged decision are info, and decided-by isn't asked of it", () => {
    const root = makeRepo();
    write(
      root,
      "cortex/decisions/0002-a.md",
      decision("0002", { "decided-by": "" }, "No sections.\n"),
    );
    commit(root);
    const mine = run(root).filter((p) => p.file.endsWith("0002-a.md"));
    expect(mine.map((p) => p.message)).toEqual([
      "No **Decision:** paragraph.",
      "No **Why:** paragraph.",
    ]);
    expect(mine.every((p) => p.fixable === false)).toBe(true);
  });

  test("a deleted or renamed merged decision is a warning", () => {
    const root = makeRepo();
    rmSync(join(root, D1));
    write(root, "cortex/decisions/0001-renamed.md", decision("0001"));
    expect(kinds(run(root))).toEqual([`immutable:${D1}`]);
  });

  test("works in a monorepo package, where the cortex isn't at the git top level", () => {
    const root = makeRepo({ sub: "packages/app" });
    expect(git(root, ["show", `main:./${D1}`]).toString()).toContain("# 0001:");
    write(
      root,
      D1,
      read(root, D1).replace(
        "**Why:** a fresh",
        "**Why:** an old and quite different",
      ),
    );
    expect(kinds(run(root))).toEqual([`immutable:${D1}`]);
  });

  test("a missing main ref is an info warning, not a silent skip", () => {
    const root = makeRepo();
    const { problems } = check({ root, dir: "cortex", mainRef: "origin/main" });
    expect(kinds(problems)).toEqual(["main-ref:cortex/decisions/"]);
    expect(problems[0]?.fixable).toBe(false);
    expect(fails(problems, true)).toBe(false);
  });
});

describe("freshness and section rules", () => {
  test("now.md older than the last commit by more than staleDays is a warning", () => {
    const root = makeRepo();
    write(root, "src/new.js", "");
    commit(root, "later", "2027-02-01T12:00:00");
    const problems = run(root);
    expect(kinds(problems)).toEqual(["stale:cortex/now.md"]);
    expect(problems[0]?.message).toMatch(/62 days/);
  });

  test("open questions need Reopen when, and milestones need their sections", () => {
    const root = makeRepo({ git: false });
    append(
      root,
      "cortex/open-questions.md",
      "\n## Another?\n\n- **Why it's open:** hm.\n",
    );
    write(
      root,
      "cortex/milestones/beta.md",
      "---\nsummary: b\nupdated: 2026-12-01\n---\n\n# Beta\n\n## Why\n\nx\n",
    );
    write(
      root,
      "cortex/milestones/overview.md",
      "---\nsummary: o\nupdated: 2026-12-01\nlayout: free\n---\n\n# Overview\n",
    );
    expect(kinds(run(root)).toSorted()).toEqual([
      "milestone:cortex/milestones/beta.md",
      "open-question:cortex/open-questions.md",
    ]);
  });
});
