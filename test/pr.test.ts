import { describe, expect, it } from "vitest";
import { checkPr } from "../scripts/pr.ts";

const body = (category: string, notes: string, breaking = "") =>
  `## Summary\n\nDid a thing.\n\n## Release Category\n\n<!-- Pick one. -->\n${category}\n\n## Release Notes\n\n<!-- Say what users get. -->\n${notes}\n\n## Breaking Changes\n\n<!-- Only if it breaks. -->\n${breaking}\n\n## Checklist\n\n- [x] done\n`;

describe("checkPr", () => {
  it("passes a complete description", () => {
    expect(
      checkPr({
        title: "feat(cli): Add a flag",
        body: body("CLI", "`check` takes `--quiet`."),
      }),
    ).toEqual([]);
  });

  it("passes a bot's PR without checking it", () => {
    expect(
      checkPr({
        title: "build(deps): Bump vitest",
        body: null,
        author: "dependabot[bot]",
      }),
    ).toEqual([]);
  });

  it("still checks a person's PR", () => {
    expect(
      checkPr({ title: "fix: A thing", body: null, author: "alan" }),
    ).not.toEqual([]);
  });

  describe("the release category", () => {
    it("is required", () => {
      const problems = checkPr({ title: "docs: Fix", body: body("", "None") });
      expect(problems).toHaveLength(1);
      expect(problems[0]).toMatch(/Release Category/);
    });

    it("is required when the section is missing", () => {
      expect(
        checkPr({ title: "docs: Fix", body: "## Summary\n\nx" }),
      ).toContainEqual(expect.stringMatching(/Release Category/));
    });

    it("must be one of the list", () => {
      const problems = checkPr({
        title: "docs: Fix",
        body: body("Misc", "None"),
      });
      expect(problems).toEqual([expect.stringMatching(/"Misc" isn't/)]);
    });

    it("is matched without regard to case", () => {
      expect(
        checkPr({ title: "docs: Fix", body: body("documentation", "None") }),
      ).toEqual([]);
    });

    it("may be a list item or code", () => {
      expect(
        checkPr({ title: "docs: Fix", body: body("- `Check`", "None") }),
      ).toEqual([]);
    });
  });

  describe("the release notes", () => {
    it.each(["feat", "fix", "perf"])("are required for %s", (type) => {
      const problems = checkPr({
        title: `${type}: Do it`,
        body: body("CLI", "None"),
      });
      expect(problems).toEqual([expect.stringMatching(/Release Notes/)]);
    });

    it("can't be blank when a docs PR leaves them out", () => {
      const problems = checkPr({
        title: "docs: Fix",
        body: body("Documentation", ""),
      });
      expect(problems).toEqual([expect.stringMatching(/Fill in/)]);
    });

    it("can't be missing for a docs PR", () => {
      const problems = checkPr({
        title: "docs: Fix",
        body: "## Release Category\n\nDocumentation\n",
      });
      expect(problems).toEqual([expect.stringMatching(/Fill in/)]);
    });

    it("can't be a bulleted None for a feat", () => {
      const problems = checkPr({
        title: "feat: Do it",
        body: body("CLI", "- None"),
      });
      expect(problems).toEqual([expect.stringMatching(/real|users should/)]);
    });

    it("are required when the section is missing", () => {
      const problems = checkPr({
        title: "fix: Do it",
        body: "## Release Category\n\nCLI\n",
      });
      expect(problems).toEqual([expect.stringMatching(/Release Notes/)]);
    });

    it("may be None for other types", () => {
      for (const type of ["docs", "chore", "ci", "test", "refactor"])
        expect(
          checkPr({
            title: `${type}: Do it`,
            body: body("Infrastructure", "None"),
          }),
        ).toEqual([]);
    });

    it("are required for a breaking change of any type", () => {
      const problems = checkPr({
        title: "chore!: Drop Node 24",
        body: body("Infrastructure", "n/a", "Node 24 no longer works."),
      });
      expect(problems).toEqual([expect.stringMatching(/Release Notes/)]);
    });
  });

  describe("breaking changes", () => {
    it("pass when the title and the section agree", () => {
      expect(
        checkPr({
          title: "feat(cli)!: Drop a flag",
          body: body("CLI", "`--old` is gone.", "Use `--new`."),
        }),
      ).toEqual([]);
    });

    it("fail when the title has ! and the section is empty", () => {
      const problems = checkPr({
        title: "feat(cli)!: Drop a flag",
        body: body("CLI", "`--old` is gone."),
      });
      expect(problems).toEqual([expect.stringMatching(/title has "!"/)]);
    });

    it("fail when the title has ! and the section says None", () => {
      const problems = checkPr({
        title: "feat(cli)!: Drop a flag",
        body: body("CLI", "`--old` is gone.", "None"),
      });
      expect(problems).toEqual([expect.stringMatching(/title has "!"/)]);
    });

    it("fail when the whole section is a bulleted placeholder", () => {
      const problems = checkPr({
        title: "feat(cli)!: Drop a flag",
        body: body("CLI", "`--old` is gone.", "- None"),
      });
      expect(problems).toEqual([expect.stringMatching(/title has "!"/)]);
    });

    it("fail when the section is filled and the title has no !", () => {
      const problems = checkPr({
        title: "feat(cli): Drop a flag",
        body: body("CLI", "`--old` is gone.", "Use `--new`."),
      });
      expect(problems).toEqual([expect.stringMatching(/mark the title/)]);
    });
  });

  it("reports every problem at once", () => {
    expect(
      checkPr({ title: "feat!: Big", body: "## Summary\n\nx" }),
    ).toHaveLength(3);
  });

  it("leaves a title that isn't a Conventional Commit to commitlint", () => {
    expect(
      checkPr({ title: "Update stuff", body: body("CLI", "None") }),
    ).toEqual([]);
  });
});

describe("checkPr with a comment in a code fence", () => {
  it("still reads the Breaking Changes after an unclosed `<!--` in a fence", () => {
    expect(
      checkPr({
        title: "feat(cli)!: Drop a flag",
        body: body(
          "CLI",
          "Write:\n\n```md\n<!-- never closed\n```",
          "Use `--x`.",
        ),
      }),
    ).toEqual([]);
  });
});
