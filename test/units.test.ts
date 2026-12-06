import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { parse, setKeys } from "../src/frontmatter.ts";
import { render } from "../src/template.ts";
import { init, snippet } from "../src/init.ts";
import { headingSlug, isDate, resolveDir } from "../src/repo.ts";
import { list } from "../src/list.ts";
import { installSkills } from "../src/skill.ts";
import { packageVersion, pinCommands, versionRange } from "../src/pin.ts";
import { newDecision } from "../src/decision.ts";
import { check } from "../src/check.ts";
import { decision, makeRepo, read, tempDir, write } from "./helpers.ts";

const CLI = join(import.meta.dirname, "..", "bin", "repo-cortex.js");
const D1 = "cortex/decisions/0001-keep-a-cortex.md";

describe("front matter", () => {
  test("reads scalars, JSON lists, bare YAML lists, and a # inside a value", () => {
    const { data, bodyLine } = parse(
      '---\nsummary: Spike #143 found "this"\nlinks: [README.md, "Discussion #105"]\nother: ["a", "b"]\n---\n# Body\n',
    );
    expect(data).toEqual({
      summary: 'Spike #143 found "this"',
      links: ["README.md", "Discussion #105"],
      other: ["a", "b"],
    });
    expect(bodyLine).toBe(6);
    expect(parse("# No front matter\n").data).toBeNull();
  });

  test("reads CRLF files", () => {
    expect(
      parse("---\r\nsummary: s\r\nupdated: 2026-12-01\r\n---\r\n# B\r\n").data,
    ).toEqual({
      summary: "s",
      updated: "2026-12-01",
    });
  });

  test("setKeys changes keys in place, appends new ones, and keeps the file's line endings", () => {
    const lf = setKeys(
      "---\nsummary: s\nstatus: accepted\nupdated: x\n---\nbody",
      {
        status: "superseded",
        "superseded-by": "0004",
      },
    );
    expect(lf).toBe(
      "---\nsummary: s\nstatus: superseded\nupdated: x\nsuperseded-by: 0004\n---\nbody",
    );
    const crlf = setKeys("---\r\nstatus: accepted\r\n---\r\nbody\r\n", {
      status: "superseded",
    });
    expect(crlf).toBe("---\r\nstatus: superseded\r\n---\r\nbody\r\n");
    expect(() => setKeys("no front matter", { a: "b" })).toThrow(
      /no front matter/,
    );
  });
});

test("render: variables, line blocks, nested blocks and inline blocks", () => {
  const t =
    "a {{x}}\n<!-- if:on -->\nkept\n<!-- if:off -->\ndropped\n<!-- endif:off -->\n<!-- endif:on -->\nb<!-- if:off --> no<!-- endif:off --><!-- if:on --> yes<!-- endif:on -->\n{{missing}}{{empty}}";
  expect(render(t, { x: 1, on: true, off: false, empty: "" })).toBe(
    "a 1\nkept\nb yes\n{{missing}}",
  );
  expect(() => render("<!-- if:a -->\n", {})).toThrow(/never closed/);
});

test("headingSlug matches GitHub's anchors", () => {
  expect(headingSlug("How far do plain files scale?")).toBe(
    "how-far-do-plain-files-scale",
  );
  expect(headingSlug("Team rule packs: declarative or code?")).toBe(
    "team-rule-packs-declarative-or-code",
  );
  expect(headingSlug("What 0.x means")).toBe("what-0x-means");
  expect(headingSlug("The foo_bar option")).toBe("the-foo_bar-option");
  expect(headingSlug("_Emphasis_ and *more*")).toBe("emphasis-and-more");
});

test("isDate wants a real calendar date", () => {
  expect(isDate("2026-12-01")).toBe(true);
  expect(isDate("2026-02-30")).toBe(false);
  expect(isDate("2020-13-45")).toBe(false);
  expect(isDate("12/1/2026")).toBe(false);
});

test("resolveDir normalizes the folder, and refuses one outside the repo", () => {
  const root = tempDir();
  expect(resolveDir(root, "cortex/")).toBe("cortex");
  expect(resolveDir(root, "./docs/cortex")).toBe("docs/cortex");
  expect(resolveDir(root, join(root, "cortex"))).toBe("cortex");
  expect(() => resolveDir(root, "../elsewhere")).toThrow(/inside the repo/);
  expect(() => resolveDir(root, root)).toThrow(/inside the repo/);
  expect(resolveDir(root)).toBe("cortex");
});

describe("init", () => {
  test("leaves out optional files, proposes 0001, and never overwrites", () => {
    const root = tempDir();
    const first = init({ root, dir: "cortex", repo: null, date: "2026-12-01" });
    expect(first.written).toEqual([
      "cortex/README.md",
      "cortex/decisions/0001-keep-a-cortex.md",
      "cortex/glossary.md",
      "cortex/now.md",
      "cortex/open-questions.md",
    ]);
    const readme = read(root, "cortex/README.md");
    expect(readme).not.toContain("gh issue list");
    expect(readme).not.toContain("milestones/");
    expect(readme).not.toContain("This repo is public");
    expect(readme).toContain(
      "TODO(cortex): CLAUDE.md, AGENTS.md or CONTRIBUTING.md",
    );
    expect(readme).not.toMatch(/<!--\s*(if|endif):|\{\{/);
    expect(read(root, D1)).toMatch(/^status: proposed$/m);
    const second = init({ root, dir: "cortex", repo: null });
    expect(second.written).toEqual([]);
    expect(second.skipped).toHaveLength(5);
  });

  test("in a nested folder, links the agent instructions from there and names --dir in its commands", () => {
    const root = tempDir();
    write(root, "AGENTS.md", "# Agents\n");
    init({ root, dir: "docs/cortex", repo: null });
    const readme = read(root, "docs/cortex/README.md");
    expect(readme).toContain("[AGENTS.md](../../AGENTS.md)");
    expect(readme).toContain(
      `npx repo-cortex@${versionRange(packageVersion)} check --dir docs/cortex`,
    );
    expect(snippet("docs/cortex")).toContain(
      'decision "<title>" --dir docs/cortex',
    );
    expect(snippet("cortex")).not.toContain("--dir");
    const errors = check({ root, dir: "docs/cortex" }).problems.filter(
      (p) => p.severity === "error",
    );
    expect(errors).toEqual([]);
  });

  test("keeps an existing cortex's numbering instead of adding a second 0001", () => {
    const root = tempDir();
    write(root, "cortex/decisions/0001-other.md", decision("0001"));
    const { written, skipped } = init({ root, dir: "cortex", repo: null });
    expect(written.some((f) => f.includes("decisions/"))).toBe(false);
    expect(skipped).toContain(D1);
    expect(readdirSync(join(root, "cortex/decisions"))).toEqual([
      "0001-other.md",
    ]);
  });

  test("refuses a malformed --repo, and --project without a repo", () => {
    expect(() => init({ root: tempDir(), dir: "cortex", repo: "foo" })).toThrow(
      /owner\/name/,
    );
    expect(() =>
      init({ root: tempDir(), dir: "cortex", repo: null, project: 5 }),
    ).toThrow(/needs a GitHub repo/);
  });
});

describe("decision", () => {
  test("refuses without a cortex, so it never makes a stray one", () => {
    const root = tempDir();
    expect(() => newDecision({ root, dir: "cortex", title: "X" })).toThrow(
      /No cortex/,
    );
    expect(existsSync(join(root, "cortex"))).toBe(false);
  });

  test("leaves decided-by for the author to fill in", () => {
    const root = makeRepo({ git: false });
    const { file } = newDecision({ root, dir: "cortex", title: "X" });
    expect(read(root, file)).toMatch(/^decided-by: TODO\(cortex\)/m);
  });

  test("an accepted replacement marks the old decision superseded; a proposed one waits", () => {
    const root = makeRepo({ git: false });
    const proposed = newDecision({
      root,
      dir: "cortex",
      title: "Maybe docs",
      supersedes: "1",
    });
    expect(proposed.superseded).toBeNull();
    expect(read(root, D1)).toMatch(/^status: accepted$/m);
    expect(read(root, proposed.file)).toMatch(/^supersedes: "0001"$/m);

    const root2 = makeRepo({ git: false });
    const { file, superseded } = newDecision({
      root: root2,
      dir: "cortex",
      title: "Keep it in docs/ instead",
      supersedes: "1",
      status: "accepted",
      decidedBy: "owner",
      date: "2026-12-01",
    });
    expect(file).toBe("cortex/decisions/0002-keep-it-in-docs-instead.md");
    expect(superseded).toBe(D1);
    expect(read(root2, D1)).toMatch(/^status: superseded$/m);
    expect(read(root2, D1)).toMatch(/^superseded-by: "0002"$/m);
    expect(read(root2, file)).toMatch(/^supersedes: "0001"$/m);
    // Its TODO markers are the only thing left.
    expect([
      ...new Set(
        check({ root: root2, dir: "cortex" }).problems.map((p) => p.kind),
      ),
    ]).toEqual(["unfinished"]);
  });

  test("refuses to supersede an already superseded decision, or one without front matter, and writes nothing", () => {
    const root = makeRepo({ git: false });
    newDecision({
      root,
      dir: "cortex",
      title: "Second",
      supersedes: "1",
      status: "accepted",
      decidedBy: "owner",
    });
    expect(() =>
      newDecision({
        root,
        dir: "cortex",
        title: "Third",
        supersedes: "1",
        status: "accepted",
      }),
    ).toThrow(/already superseded by 0002/);
    write(root, "cortex/decisions/0003-bare.md", "# 0003: Bare\n");
    expect(() =>
      newDecision({
        root,
        dir: "cortex",
        title: "Fourth",
        supersedes: "3",
        status: "accepted",
      }),
    ).toThrow(/no front matter/);
    expect(readdirSync(join(root, "cortex/decisions")).toSorted()).toEqual([
      "0001-keep-a-cortex.md",
      "0002-second.md",
      "0003-bare.md",
    ]);
  });
});

test("list filters decisions by status, and handles a trailing slash on the folder", () => {
  const root = makeRepo({ git: false });
  expect(
    list({ root, dir: "cortex", status: "accepted" }).map((e) => e.file),
  ).toEqual([D1]);
  expect(list({ root, dir: "cortex" })).toHaveLength(6);
  expect(
    list({ root, dir: resolveDir(root, "cortex/"), decisionsOnly: true }),
  ).toHaveLength(1);
});

test("skill installs into the project's .claude/skills, and --force replaces it", () => {
  const root = tempDir();
  expect(installSkills({ root }).installed).toEqual(["build-cortex"]);
  expect(read(root, ".claude/skills/build-cortex/SKILL.md")).toMatch(
    /^---\nname: build-cortex/,
  );
  expect(installSkills({ root }).skipped).toEqual(["build-cortex"]);
  write(root, ".claude/skills/build-cortex/stale.md", "old");
  installSkills({ root, force: true });
  expect(existsSync(join(root, ".claude/skills/build-cortex/stale.md"))).toBe(
    false,
  );
});

describe("pinning the CLI version", () => {
  const unpinned = /npx repo-cortex(?=\s|$|[`"'])/m;
  const skillFiles = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory()
        ? skillFiles(join(dir, e.name))
        : e.name.endsWith(".md")
          ? [join(dir, e.name)]
          : [],
    );

  test("a range holds the minor in 0.x, the major from 1.0, and a prerelease pins itself", () => {
    expect(versionRange("0.1.0")).toBe("0.1");
    expect(versionRange("0.2.7")).toBe("0.2");
    expect(versionRange("1.4.2")).toBe("1");
    expect(versionRange("12.0.0")).toBe("12");
    expect(versionRange("1.0.0+sha.123")).toBe("1");
    expect(versionRange("0.3.1+sha.123")).toBe("0.3");
    expect(versionRange("0.2.0-alpha.3+sha.123")).toBe("0.2.0-alpha.3");
    expect(versionRange("0.2.0-alpha.3")).toBe("0.2.0-alpha.3");
    for (const bad of [
      "",
      "1",
      "1.0",
      "v1.0.0",
      "1.0.0.0",
      "latest",
      "01.0.0x",
    ])
      expect(() => versionRange(bad)).toThrow(/valid semantic version/);
    expect(versionRange("0.1.0-bootstrap.0")).toBe("0.1.0-bootstrap.0");
  });

  test("pins the command and nothing else", () => {
    expect(
      pinCommands(
        '`npx repo-cortex check` and repo-cortex list, in cortex/repo-cortex.md, not npx repo-cortex@0.1 or npx repo-cortex-x, npx repo-cortex.tgz or npx repo-cortex/bin/repo-cortex.js. "npx repo-cortex"\nnpx repo-cortex',
        "0.3.1",
      ),
    ).toBe(
      '`npx repo-cortex@0.3 check` and repo-cortex list, in cortex/repo-cortex.md, not npx repo-cortex@0.1 or npx repo-cortex-x, npx repo-cortex.tgz or npx repo-cortex/bin/repo-cortex.js. "npx repo-cortex@0.3"\nnpx repo-cortex@0.3',
    );
  });

  test("the installed skill names the package's range, and the source stays unpinned", () => {
    const sourceDir = join(import.meta.dirname, "../skills/build-cortex");
    const sourceFiles = skillFiles(sourceDir);
    const before = sourceFiles.map((f) => readFileSync(f));
    const source = read(sourceDir, "SKILL.md");
    const root = tempDir();
    installSkills({ root });
    const range = versionRange(packageVersion);
    const dest = join(root, ".claude/skills/build-cortex");
    const installed = read(dest, "SKILL.md");
    expect(installed).toContain(`npx repo-cortex@${range} check`);
    for (const file of skillFiles(dest)) {
      expect(readFileSync(file, "utf8")).not.toMatch(unpinned);
    }
    sourceFiles.forEach((f, i) =>
      expect(readFileSync(f).equals(before[i]!)).toBe(true),
    );
    expect(source).toMatch(unpinned);
    expect(source).not.toContain("npx repo-cortex@");
    expect(installed).toContain(
      "node <path-to-repo-cortex>/bin/repo-cortex.js",
    );
  });

  test("a prerelease skill install pins the exact version", () => {
    const root = tempDir();
    installSkills({ root, version: "0.2.0-alpha.3" });
    const installed = read(root, ".claude/skills/build-cortex/SKILL.md");
    expect(installed).toContain("npx repo-cortex@0.2.0-alpha.3 check");
    expect(installed).not.toMatch(unpinned);
  });

  test("init and snippet write pinned commands", () => {
    const root = tempDir();
    write(root, "AGENTS.md", "# Agents\n");
    init({ root, dir: "cortex", repo: null, version: "1.4.2" });
    for (const file of [
      read(root, "cortex/README.md"),
      read(root, D1),
      snippet("cortex", "1.4.2"),
    ]) {
      expect(file).toContain("npx repo-cortex@1 ");
      expect(file).not.toMatch(unpinned);
    }
    expect(snippet("cortex")).toContain(
      `npx repo-cortex@${versionRange(packageVersion)} check`,
    );
    expect(snippet("cortex", "0.2.0-alpha.3")).toContain(
      "npx repo-cortex@0.2.0-alpha.3 check",
    );
  });
});

/** Run the CLI in `root` and return its exit code. */
function exit(root: string, ...args: string[]): number {
  try {
    execFileSync(process.execPath, [CLI, ...args, "-C", root], {
      stdio: "pipe",
    });
    return 0;
  } catch (e) {
    return (e as { status: number }).status;
  }
}

describe("the CLI", () => {
  test("check exits 1 on errors, 0 on warnings, 1 on fixable warnings with --strict", () => {
    const root = makeRepo({ git: false });
    expect(exit(root, "check")).toBe(0);
    expect(exit(root, "decision", "Something new")).toBe(0);
    expect(exit(root, "check")).toBe(0);
    expect(exit(root, "check", "--strict")).toBe(1);
    // A stale path in a decision can't be fixed (its text never changes), so --strict lets it pass.
    write(
      root,
      "cortex/decisions/0002-something-new.md",
      decision("0002", {}, "**Decision:** moved `src/old.js`.\n\n**Why:** y\n"),
    );
    expect(exit(root, "check", "--strict")).toBe(0);
    expect(exit(root, "check", "--dir", "nowhere")).toBe(1);
    expect(exit(root, "check", "--dir", "cortex/")).toBe(0);
  });

  test("mistakes are usage errors (exit 2), not silent no-ops", () => {
    const root = makeRepo({ git: false });
    expect(exit(root)).toBe(2);
    expect(exit(root, "bogus")).toBe(2);
    expect(exit(root, "check", "../other")).toBe(2);
    expect(exit(root, "check", "--global")).toBe(2);
    expect(exit(root, "check", "--stale-days", "")).toBe(2);
    expect(exit(root, "check", "--stale-days", "-3")).toBe(2);
    expect(exit(root, "list", "--status", "acepted")).toBe(2);
    expect(exit(root, "init", "--repo", "foo")).toBe(2);
    expect(exit(root, "decision", "X", "--supersedes", "99")).toBe(2);
    expect(exit(root, "check", "--dir", "../outside")).toBe(2);
    expect(exit(root, "--help")).toBe(0);
  });
});
