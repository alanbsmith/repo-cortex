import { describe, expect, it } from "vitest";
import {
  insertEntry,
  mergedPrs,
  renderPrs,
  type MergedPr,
} from "../scripts/changelog.ts";
import { CATEGORY_NAMES } from "../scripts/conventions.ts";
import {
  isBot,
  normalizeCategory,
  parseBody,
  parseTitle,
} from "../scripts/pr.ts";

const pr = (
  number: number,
  title: string,
  body: string | null = null,
  author = "alan",
): MergedPr => ({
  number,
  title,
  body,
  url: `https://github.com/acme/widget/pull/${number}`,
  author,
});

describe("parseBody", () => {
  it("strips nested comments until none are left", () => {
    const body = parseBody(
      "## Release Notes\n\nBefore <!<!-- x -->-- hidden --> after.\n",
    );
    expect(body.notes).toBe("Before  after.");
    expect(body.notes).not.toContain("<!--");
  });

  it("drops an unclosed comment and what follows it", () => {
    const body = parseBody(
      "## Release Notes\n\nKept.\n\n<!-- never closed\n\n## Breaking Changes\n\nHidden.\n",
    );
    expect(body.notes).toBe("Kept.");
    expect(body.breaking).toBe("");
  });

  it("keeps a comment inside a code fence as written", () => {
    const body = parseBody(
      "## Release Notes\n\nUse it:\n\n```md\n<!-- if:public -->\nx\n<!-- endif:public -->\n```\n\n<!-- gone -->Done.\n",
    );
    expect(body.notes).toBe(
      "Use it:\n\n```md\n<!-- if:public -->\nx\n<!-- endif:public -->\n```\n\nDone.",
    );
  });

  it("keeps an unclosed comment in a fence and the sections after it", () => {
    const body = parseBody(
      "## Release Notes\n\n```md\n<!-- never closed\n```\n\n## Breaking Changes\n\nUse `--x`.\n",
    );
    expect(body.notes).toContain("<!-- never closed");
    expect(body.breaking).toBe("Use `--x`.");
  });

  it("keeps a comment inside an inline code span", () => {
    const body = parseBody(
      "## Release Notes\n\nWrite `<!--` to open one <!-- hidden -->.\n",
    );
    expect(body.notes).toBe("Write `<!--` to open one .");
  });

  it("leaves a normal template body alone", () => {
    const body = parseBody(
      "## Summary\n\nx\n\n## Release Category\n\n<!-- Pick one. -->\nCheck\n\n## Release Notes\n\nNew rule.\n",
    );
    expect(body.category).toBe("Check");
    expect(body.notes).toBe("New rule.");
  });

  it("treats a bulleted placeholder as empty", () => {
    for (const text of ["- None", "* N/A", "- -", "+ none."]) {
      const body = parseBody(
        `## Release Notes\n\n${text}\n\n## Breaking Changes\n\n${text}\n`,
      );
      expect(body.notes).toBe("");
      expect(body.breaking).toBe("");
    }
    expect(parseBody("## Release Notes\n\n- None\n- A thing\n").notes).toBe(
      "- None\n- A thing",
    );
  });

  it("reads the sections, ignoring comments and empty values", () => {
    const body = parseBody(
      "## Summary\n\nx\n\n## Release Category\n\n<!-- pick one -->\n- `Check`\n\n## Release Notes\n\nThe check now warns.\r\n\n## Breaking Changes\n\nN/A\n",
    );
    expect(body.category).toBe("Check");
    expect(body.notes).toBe("The check now warns.");
    expect(body.breaking).toBe("");
    expect(body.sections.has("summary")).toBe(true);
  });

  it("keeps a fenced example's headings inside the section", () => {
    const body = parseBody(
      "## Release Notes\n\nUse it:\n\n````md\n```\n## Checklist\n```\n## Checklist\n````\n\nDone.\n\n## Checklist\n\n- [ ] x\n",
    );
    expect(body.notes).toContain("Done.");
    expect(body.notes).toContain("```\n## Checklist\n```");
    expect(body.sections.get("checklist")).toBe("- [ ] x");
  });

  it("treats an empty category as none", () => {
    expect(parseBody("## Release Category\n\nN/A\n").category).toBeUndefined();
    expect(
      parseBody("## Release Category\n\n- None\n").category,
    ).toBeUndefined();
  });

  it("treats None and a dash as no notes, and a missing section as absent", () => {
    expect(parseBody("## Release Notes\n\nNone.\n").notes).toBe("");
    expect(parseBody("## Release Notes\n\n-\n").notes).toBe("");
    expect(parseBody(null).sections.size).toBe(0);
  });
});

describe("titles, categories and bots", () => {
  it("splits a Conventional Commit title", () => {
    expect(parseTitle("feat(cli)!: Drop a flag")).toEqual({
      type: "feat",
      scope: "cli",
      breaking: true,
      subject: "Drop a flag",
    });
    expect(parseTitle("not conventional")).toBeUndefined();
  });

  it("matches a category without regard to case", () => {
    expect(normalizeCategory("check")).toBe("Check");
    expect(normalizeCategory("Nope")).toBeUndefined();
    expect(CATEGORY_NAMES).toEqual([
      "CLI",
      "Check",
      "Templates",
      "Skill",
      "Documentation",
      "Infrastructure",
    ]);
  });

  it("spots bots", () => {
    expect(isBot("dependabot[bot]")).toBe(true);
    expect(isBot("app/dependabot")).toBe(true);
    expect(isBot("alan")).toBe(false);
  });
});

describe("renderPrs", () => {
  const prs = [
    pr(9, "chore(deps): Bump vitest", null, "dependabot[bot]"),
    pr(7, "docs: Explain releases", "## Release Category\n\nDocumentation\n"),
    pr(
      3,
      "feat(check): Warn about a stale log",
      "## Release Category\n\nCheck\n\n## Release Notes\n\nNew warning.\n\nIt is `(info)` only.\n",
    ),
    pr(
      5,
      "fix(cli)!: Drop a flag",
      "## Release Category\n\nCLI\n\n## Release Notes\n\nThe flag is gone.\n\n## Breaking Changes\n\nUse `--x` instead.\n",
    ),
    pr(8, "chore: Tidy", "no sections here"),
  ];

  it("lists breaking changes first, then categories in order, then Dependencies and Other", () => {
    const out = renderPrs(prs);
    expect(out).toBe(
      [
        "#### Breaking changes",
        "",
        "- fix(cli)!: Drop a flag ([#5](https://github.com/acme/widget/pull/5), [@alan](https://github.com/alan))",
        "  Use `--x` instead.",
        "",
        "#### CLI",
        "",
        "- fix(cli)!: Drop a flag ([#5](https://github.com/acme/widget/pull/5), [@alan](https://github.com/alan))",
        "  The flag is gone.",
        "",
        "#### Check",
        "",
        "- feat(check): Warn about a stale log ([#3](https://github.com/acme/widget/pull/3), [@alan](https://github.com/alan))",
        "  New warning.",
        "",
        "  It is `(info)` only.",
        "",
        "#### Documentation",
        "",
        "- docs: Explain releases ([#7](https://github.com/acme/widget/pull/7), [@alan](https://github.com/alan))",
        "",
        "#### Dependencies",
        "",
        "- chore(deps): Bump vitest ([#9](https://github.com/acme/widget/pull/9), [@dependabot](https://github.com/dependabot))",
        "",
        "#### Other",
        "",
        "- chore: Tidy ([#8](https://github.com/acme/widget/pull/8), [@alan](https://github.com/alan))",
      ].join("\n"),
    );
  });

  it("is empty with no PRs", () => {
    expect(renderPrs([])).toBe("");
  });
});

const api = (
  n: number,
  head: string,
  base: string,
  merged = true,
  headRepo = "acme/widget",
) => ({
  number: n,
  title: `feat: PR ${n}`,
  body: null,
  html_url: `u${n}`,
  merged_at: merged ? "2026-12-01T00:00:00Z" : null,
  user: { login: "alan" },
  head: { ref: head, repo: { full_name: headRepo } },
  base: { ref: base, repo: { full_name: "acme/widget" } },
});

describe("mergedPrs", () => {
  it("walks every commit, keeps merged PRs once, and drops the umbrella PR", () => {
    const pulls: Record<string, ReturnType<typeof api>[]> = {
      a: [api(1, "topic/1", "release/x"), api(10, "release/x", "main")],
      b: [
        api(2, "topic/2", "release/x"),
        api(10, "release/x", "main"),
        api(3, "topic/3", "main", false),
      ],
      c: [api(2, "topic/2", "release/x")],
    };
    const out = mergedPrs("v1", "HEAD", {
      commits: () => ["a", "b", "c"],
      pullsOf: (sha) => pulls[sha] ?? [],
    });
    expect(out.map((p) => p.number).toSorted()).toEqual([1, 2]);
  });

  it("drops the release PR from its throwaway branch, and keeps other merge/ branches and forks", () => {
    const out = mergedPrs("v1", "HEAD", {
      commits: () => ["a", "b"],
      pullsOf: (sha) =>
        ({
          a: [
            api(1, "topic/1", "prerelease/alpha"),
            api(10, "merge/prerelease-alpha-into-main-abc1234", "main"),
            api(11, "merge/prerelease-alpha-into-main", "main"),
          ],
          b: [
            api(12, "merge/fix", "main"),
            api(
              13,
              "merge/prerelease-alpha-into-main",
              "main",
              true,
              "someone/widget",
            ),
          ],
        })[sha] ?? [],
    });
    expect(out.map((p) => p.number).toSorted()).toEqual([1, 10, 12, 13]);
  });

  it("keeps a fork's PR even when its head branch is named like an upstream base", () => {
    const out = mergedPrs("v1", "HEAD", {
      commits: () => ["a"],
      pullsOf: () => [
        api(1, "topic/1", "main"),
        api(2, "main", "main", true, "someone/widget"),
      ],
    });
    expect(out.map((p) => p.number).toSorted()).toEqual([1, 2]);
  });

  it("lists an integration PR whose commits have no PRs of their own", () => {
    const out = mergedPrs("v1", "HEAD", {
      commits: () => ["a"],
      pullsOf: () => [api(10, "release/x", "main")],
    });
    expect(out.map((p) => p.number)).toEqual([10]);
  });
});

describe("insertEntry", () => {
  const log =
    "# Changelog\n\nIntro.\n\n## Releases\n\n### 0.2.0 (2026-11-01)\n\n#### CLI\n\n- old\n\n## Footer\n\nend\n";

  it("adds the entry above the newest one", () => {
    const out = insertEntry(log, "0.3.0", "2026-12-04", "#### CLI\n\n- new");
    expect(out.indexOf("### 0.3.0 (2026-12-04)")).toBeLessThan(
      out.indexOf("### 0.2.0"),
    );
    expect(out).toContain("## Footer");
  });

  it("adds the first entry at the end of an empty section", () => {
    const out = insertEntry(
      "# C\n\n## Releases\n",
      "0.1.0",
      "2026-12-04",
      "#### CLI",
    );
    expect(out).toContain(
      "## Releases\n\n### 0.1.0 (2026-12-04)\n\n#### CLI\n",
    );
  });

  it("fills an unreleased entry, keeping the entries after it", () => {
    const text = log.replace(
      "## Releases\n",
      "## Releases\n\n### 0.3.0 (unreleased)\n\n#### CLI\n\n- stale\n",
    );
    const out = insertEntry(
      text,
      "0.3.0",
      "2026-12-04",
      "#### Check\n\n- fresh",
    );
    expect(out).toContain("### 0.3.0 (2026-12-04)");
    expect(out).not.toContain("stale");
    expect(out).toContain("- old");
  });

  it("refuses to overwrite a dated entry that mentions unreleased", () => {
    const text = log.replace(
      "### 0.2.0 (2026-11-01)",
      "### 0.2.0 (2026-11-01) <!-- formerly unreleased -->",
    );
    expect(() => insertEntry(text, "0.2.0", "2026-12-04", "x")).toThrow(
      /already has a dated entry/,
    );
  });

  it("fills an unreleased heading with trailing whitespace", () => {
    const text = log.replace(
      "### 0.2.0 (2026-11-01)",
      "### 0.2.0 (unreleased)  ",
    );
    expect(
      insertEntry(text, "0.2.0", "2026-12-04", "#### CLI\n\n- new"),
    ).toContain("### 0.2.0 (2026-12-04)");
  });

  it("keeps a fenced heading inside an unreleased entry it replaces", () => {
    const text =
      "# C\n\n## Releases\n\n### 0.3.0 (unreleased)\n\n```md\n### Example\n```\n\nstale\n\n### 0.2.0 (2026-11-01)\n\n- old\n";
    const out = insertEntry(text, "0.3.0", "2026-12-04", "#### CLI\n\n- new");
    expect(out).not.toContain("Example");
    expect(out).not.toContain("```");
    expect(out).not.toContain("stale");
    expect(out).toContain("### 0.2.0 (2026-11-01)\n\n- old");
  });

  it("inserts above an entry that contains a fence", () => {
    const text =
      "# C\n\n## Releases\n\n```md\n## Releases\n### 9.9.9 (fake)\n```\n\n### 0.2.0 (2026-11-01)\n\n```md\n## Not a section\n### 0.3.0 (2026-01-01)\n```\n";
    const out = insertEntry(text, "0.3.0", "2026-12-04", "- new");
    expect(out.indexOf("### 0.3.0 (2026-12-04)")).toBeGreaterThan(
      out.indexOf("```md\n## Releases"),
    );
    expect(out.indexOf("### 0.3.0 (2026-12-04)")).toBeLessThan(
      out.indexOf("### 0.2.0"),
    );
    expect(out).toContain("### 0.3.0 (2026-01-01)\n```");
  });

  it("refuses to overwrite a dated entry", () => {
    expect(() => insertEntry(log, "0.2.0", "2026-12-04", "x")).toThrow(
      /already has a dated entry/,
    );
  });

  it("needs a Releases section", () => {
    expect(() => insertEntry("# C\n", "0.1.0", "2026-12-04", "x")).toThrow(
      /no "## Releases"/,
    );
  });
});
