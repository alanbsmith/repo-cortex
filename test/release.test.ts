import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import {
  changelogEntry,
  check,
  previousTagOf,
  releaseNotes,
  releaseVersion,
  run,
  tagState,
} from "../scripts/release.ts";
import { commit, git, tempDir, write } from "./helpers.ts";

const pkg = (version: string, repository = "") =>
  JSON.stringify({ name: "x", version, ...(repository && { repository }) });

const entry = (heading: string, body = "#### Features\n\n- Add a thing\n") =>
  `# Changelog\n\n## Releases\n\n${heading}\n\n${body}\n### 0.0.1 (2026-01-01)\n\n#### Fixes\n\n- Old\n`;

/** A folder with a package.json at `version` and a changelog. */
function project(version: string, changelog?: string): string {
  const root = tempDir();
  write(root, "package.json", pkg(version));
  if (changelog !== undefined) write(root, "CHANGELOG.md", changelog);
  return root;
}

/** Commits a change in `root` (a repo), then tags it if `tag` is given. */
function advance(root: string, tag = ""): void {
  write(root, "n", String(Math.random()));
  commit(root);
  if (tag) git(root, ["tag", tag]);
}

const ready = () => project("1.2.3", entry("### 1.2.3 (2026-12-01)"));

describe("releaseVersion", () => {
  it("reads the version", () => {
    expect(releaseVersion(project("1.2.3"))).toBe("1.2.3");
    expect(releaseVersion(project("1.2.3-alpha.1"))).toBe("1.2.3-alpha.1");
  });

  it("rejects a version that isn't semver", () => {
    expect(() => releaseVersion(project("1.2"))).toThrow(
      'package.json version "1.2" is not semver.',
    );
    const root = tempDir();
    write(root, "package.json", "{}");
    expect(() => releaseVersion(root)).toThrow("is not semver");
  });

  it("applies the strict SemVer grammar", () => {
    for (const bad of [
      "1.2.3-alpha..01",
      "1.2.3-01",
      "01.2.3",
      "1.2.3-",
      "1.2.3+",
    ]) {
      expect(() => releaseVersion(project(bad))).toThrow("is not semver");
    }
    for (const good of ["0.0.0", "1.2.3-0.alpha-1.x", "1.2.3+build.5"]) {
      expect(releaseVersion(project(good))).toBe(good);
    }
  });

  it("reports a missing or malformed package.json", () => {
    expect(() => releaseVersion(tempDir())).toThrow("Can't read package.json");
    const bad = tempDir();
    write(bad, "package.json", "{ nope");
    expect(() => releaseVersion(bad)).toThrow("Can't read package.json");
    write(bad, "package.json", "[]");
    expect(() => releaseVersion(bad)).toThrow("isn't a JSON object");
  });
});

describe("changelogEntry", () => {
  it("returns the heading's note and the body up to the next entry", () => {
    expect(changelogEntry(ready(), "1.2.3")).toEqual({
      note: "2026-12-01",
      body: "#### Features\n\n- Add a thing",
    });
  });

  it("returns null without a changelog or a matching heading", () => {
    expect(changelogEntry(project("1.2.3"), "1.2.3")).toBeNull();
    expect(changelogEntry(ready(), "9.9.9")).toBeNull();
  });

  it("ends an entry at any heading of level 1 to 3", () => {
    for (const next of ["## Appendix", "### Upgrade guide", "# Notes"]) {
      const root = project(
        "1.2.3",
        `## Releases\n\n### 1.2.3 (2026-12-01)\n\n${next}\n\nText\n`,
      );
      expect(changelogEntry(root, "1.2.3")?.body).toBe("");
      expect(() => check(root, "v1.2.3")).toThrow("is empty");
    }
  });

  it("only looks under ## Releases", () => {
    const root = project(
      "1.2.3",
      "# Changelog\n\n## Notes\n\n### 1.2.3 (2026-12-01)\n\n- Wrong\n\n## Releases\n\n### 1.2.2 (2026-11-01)\n\n- Right\n",
    );
    expect(changelogEntry(root, "1.2.3")).toBeNull();
    expect(changelogEntry(root, "1.2.2")?.body).toBe("- Right");
  });

  it("ends the last entry at the next ## heading", () => {
    const root = project(
      "1.2.3",
      "## Releases\n\n### 1.2.3 (2026-12-01)\n\n- Done\n\n## Footer\n\nLinks\n",
    );
    expect(changelogEntry(root, "1.2.3")?.body).toBe("- Done");
  });

  it("fails without a ## Releases section", () => {
    const root = project("1.2.3", "### 1.2.3 (2026-12-01)\n\n- Done\n");
    expect(() => changelogEntry(root, "1.2.3")).toThrow("no ## Releases");
    expect(() => check(root, "v1.2.3")).toThrow("no ## Releases");
  });

  it("keeps #### sections in the entry", () => {
    expect(changelogEntry(ready(), "1.2.3")?.body).toContain("#### Features");
  });

  it("keeps a longer fence open until a matching closer", () => {
    const root = project(
      "1.2.3",
      "## Releases\n\n### 1.2.3 (2026-12-01)\n\n````md\n```\n### 0.0.1 (2026-01-01)\n```\n````\n\nText\n",
    );
    const body = changelogEntry(root, "1.2.3")?.body;
    expect(body).toContain("### 0.0.1 (2026-01-01)");
    expect(body).toContain("Text");
    // A closer with text after it, or of the other character, doesn't close the fence.
    const open = project(
      "1.2.3",
      "## Releases\n\n### 1.2.3 (2026-12-01)\n\n```md\n``` x\n~~~\n## Hidden\n```\n\nText\n",
    );
    expect(changelogEntry(open, "1.2.3")?.body).toContain("## Hidden");
  });

  it("doesn't read a heading inside a code fence as an entry", () => {
    const root = project(
      "1.2.3",
      "## Releases\n\n### 1.2.3 (2026-12-01)\n\n```md\n### 0.0.1 (2026-01-01)\n```\n\nText\n",
    );
    expect(changelogEntry(root, "1.2.3")?.body).toContain("Text");
  });
});

describe("version command", () => {
  it("prints the version", () => {
    expect(run(project("0.4.0"), ["version"])).toBe("0.4.0");
  });

  it("fails on a bad version", () => {
    expect(() => run(project("nope"), ["version"])).toThrow("not semver");
  });
});

describe("check", () => {
  it("passes for a matching stable tag with a dated entry", () => {
    expect(check(ready(), "v1.2.3").note).toBe("2026-12-01");
    expect(run(ready(), ["check", "v1.2.3"])).toBe(
      "v1.2.3 is ready to release.",
    );
  });

  it("rejects a mismatched tag", () => {
    expect(() => check(ready(), "v1.2.4")).toThrow(
      "doesn't match package.json version 1.2.3",
    );
    expect(() => check(ready(), "1.2.3")).toThrow("not a stable release tag");
  });

  it("rejects a tag with leading zeros", () => {
    expect(() => check(project("1.2.3"), "v01.2.3")).toThrow(
      "not a stable release tag",
    );
  });

  it("rejects a prerelease tag", () => {
    const root = project(
      "1.2.3-alpha.1",
      entry("### 1.2.3-alpha.1 (2026-12-01)"),
    );
    expect(() => check(root, "v1.2.3-alpha.1")).toThrow(
      "not a stable release tag",
    );
  });

  it("rejects a missing changelog or entry", () => {
    expect(() => check(project("1.2.3"), "v1.2.3")).toThrow(
      "has no entry for 1.2.3",
    );
    expect(() =>
      check(project("1.2.4", entry("### 1.2.3 (2026-12-01)")), "v1.2.4"),
    ).toThrow("has no entry for 1.2.4");
  });

  it("rejects an empty entry", () => {
    const root = project("1.2.3", entry("### 1.2.3 (2026-12-01)", "\n"));
    expect(() => check(root, "v1.2.3")).toThrow("entry for 1.2.3 is empty");
  });

  it("rejects an undated entry", () => {
    expect(() => check(project("1.2.3", entry("### 1.2.3")), "v1.2.3")).toThrow(
      "has no date",
    );
    expect(() =>
      check(project("1.2.3", entry("### 1.2.3 (soon)")), "v1.2.3"),
    ).toThrow("has no date");
  });

  it("rejects an unreleased entry", () => {
    expect(() =>
      check(project("1.2.3", entry("### 1.2.3 (unreleased)")), "v1.2.3"),
    ).toThrow("marked (unreleased)");
  });

  it("fails the command without a tag", () => {
    expect(() => run(ready(), ["check"])).toThrow("needs a tag");
  });
});

const repo = () => {
  const root = tempDir();
  git(root, ["init", "-q", "-b", "main"]);
  return root;
};

describe("previousTagOf", () => {
  it("finds the nearest earlier stable tag in the history", () => {
    const root = repo();
    advance(root, "v0.9.0");
    advance(root, "v0.10.0");
    advance(root, "v1.0.0-alpha.1");
    advance(root, "v1.0.0");
    advance(root, "v1.1.0-beta.1");
    advance(root, "v1.1.0");
    expect(previousTagOf(root, "v1.1.0")).toBe("v1.0.0");
    expect(previousTagOf(root, "v1.0.0")).toBe("v0.10.0");
    expect(previousTagOf(root, "v0.9.0")).toBeNull();
  });

  it("ignores a higher tag on an unrelated branch", () => {
    const root = repo();
    advance(root, "v1.0.0");
    git(root, ["switch", "-q", "-c", "side"]);
    advance(root, "v1.2.2");
    git(root, ["switch", "-q", "main"]);
    advance(root, "v1.2.3");
    expect(previousTagOf(root, "v1.2.3")).toBe("v1.0.0");
  });

  it("looks back from HEAD when the tag doesn't exist yet", () => {
    const root = repo();
    advance(root, "v1.0.0");
    advance(root, "v1.1.0");
    advance(root);
    expect(previousTagOf(root, "v1.2.0")).toBe("v1.1.0");
  });

  it("returns null outside a git repo, without history or for an unstable tag", () => {
    expect(previousTagOf(tempDir(), "v1.0.0")).toBeNull();
    const root = repo();
    advance(root, "v1.0.0");
    expect(previousTagOf(root, "v1.0.0")).toBeNull();
    expect(previousTagOf(root, "v1.0.0-alpha.1")).toBeNull();
  });
});

describe("notes", () => {
  const body = [
    "#### Features",
    "",
    "- See [the guide](docs/guide.md) and [more](./CONTRIBUTING.md#setup).",
    "- Keep [site](https://example.com/a), [top](#top) and [root](/x).",
    "",
    "```md",
    "#### Not a heading",
    "[kept](docs/guide.md)",
    "```",
  ].join("\n");

  it("turns #### into ### and points relative links at the tag", () => {
    const root = project("1.2.3", entry("### 1.2.3 (2026-12-01)", body));
    const out = releaseNotes(root, "v1.2.3", { GITHUB_REPOSITORY: "o/r" });
    expect(out).toContain("### Features");
    expect(out).not.toContain("#### Features");
    expect(out).toContain(
      "[the guide](https://github.com/o/r/blob/v1.2.3/docs/guide.md)",
    );
    expect(out).toContain(
      "[more](https://github.com/o/r/blob/v1.2.3/CONTRIBUTING.md#setup)",
    );
    expect(out).toContain("[site](https://example.com/a)");
    expect(out).toContain("[top](#top)");
    expect(out).toContain("[root](/x)");
    expect(out).toContain("#### Not a heading\n[kept](docs/guide.md)");
  });

  it("leaves a fake heading inside a longer fence alone", () => {
    const root = project(
      "1.2.3",
      entry(
        "### 1.2.3 (2026-12-01)",
        "#### A\n\n````md\n```\n#### B\n[k](x.md)\n```\n#### C\n````\n\n#### D\n",
      ),
    );
    const out = releaseNotes(root, "v1.2.3", { GITHUB_REPOSITORY: "o/r" });
    expect(out).toContain("### A");
    expect(out).toContain("#### B\n[k](x.md)\n```\n#### C");
    expect(out).toContain("### D");
  });

  it("converts headings even when no repository is known", () => {
    const root = project(
      "1.2.3",
      entry("### 1.2.3 (2026-12-01)", "#### Features\n\n- [g](a.md)\n"),
    );
    expect(releaseNotes(root, "v1.2.3", {})).toBe(
      "### Features\n\n- [g](a.md)",
    );
  });

  it("ends with a compare link when there's an earlier tag", () => {
    const root = ready();
    git(root, ["init", "-q", "-b", "main"]);
    advance(root, "v1.0.0");
    advance(root, "v1.2.3");
    const out = releaseNotes(root, "v1.2.3", { GITHUB_REPOSITORY: "o/r" });
    expect(
      out.endsWith(
        "\n\n**Full changelog**: https://github.com/o/r/compare/v1.0.0...v1.2.3",
      ),
    ).toBe(true);
  });

  it("has no compare link without GITHUB_REPOSITORY or an earlier tag", () => {
    const root = ready();
    git(root, ["init", "-q", "-b", "main"]);
    advance(root, "v1.0.0");
    advance(root, "v1.2.3");
    expect(releaseNotes(root, "v1.2.3", {})).not.toContain("Full changelog");
    const alone = ready();
    git(alone, ["init", "-q", "-b", "main"]);
    advance(alone, "v1.2.3");
    expect(
      releaseNotes(alone, "v1.2.3", { GITHUB_REPOSITORY: "o/r" }),
    ).not.toContain("Full changelog");
  });

  it("links to the package.json repository without GITHUB_REPOSITORY", () => {
    const root = ready();
    write(root, "package.json", pkg("1.2.3", "git+https://github.com/o/r.git"));
    write(
      root,
      "CHANGELOG.md",
      entry("### 1.2.3 (2026-12-01)", "- [g](a.md)\n"),
    );
    expect(releaseNotes(root, "v1.2.3", {})).toBe(
      "- [g](https://github.com/o/r/blob/v1.2.3/a.md)",
    );
  });

  it("fails when the tag isn't ready", () => {
    expect(() => run(project("1.2.3"), ["notes", "v1.2.3"], {})).toThrow(
      "has no entry",
    );
  });
});

const script = (root: string, args: string[]) => {
  try {
    const out = execFileSync(
      "node",
      [new URL("../scripts/release.ts", import.meta.url).pathname, ...args],
      { cwd: root, encoding: "utf8", stdio: "pipe" },
    );
    return { code: 0, out, err: "" };
  } catch (e) {
    const { status, stdout, stderr } = e as {
      status: number;
      stdout: string;
      stderr: string;
    };
    return { code: status, out: stdout, err: stderr };
  }
};

describe("the script", () => {
  it("prints the version and exits 0", () => {
    expect(script(ready(), ["version"])).toMatchObject({
      code: 0,
      out: "1.2.3\n",
    });
  });

  it("prints ::error:: and exits 1 on a failure", () => {
    const r = script(ready(), ["check", "v9.9.9"]);
    expect(r.code).toBe(1);
    expect(r.err).toMatch(/^::error::Tag "v9\.9\.9" doesn't match/);
  });

  it("reports a missing package.json as ::error:: without a stack trace", () => {
    const r = script(tempDir(), ["version"]);
    expect(r.code).toBe(1);
    expect(r.err).toMatch(/^::error::Can't read package\.json/);
    expect(r.err).not.toContain("    at ");
  });

  it("prints the usage for an unknown command", () => {
    const r = script(ready(), ["bogus"]);
    expect(r.code).toBe(1);
    expect(r.err).toContain("Unknown command");
    expect(r.err).toContain("Usage: node scripts/release.ts");
  });
});

const gitRepo = () => {
  const root = tempDir();
  git(root, ["init", "-q", "-b", "main"]);
  advance(root);
  return root;
};
const head = (root: string) =>
  execFileSync("git", ["-C", root, "rev-parse", "HEAD"], {
    encoding: "utf8",
  }).trim();

describe("tagState", () => {
  it("says a tag that doesn't exist is missing", () => {
    const root = gitRepo();
    expect(tagState(root, "v1.2.3", head(root))).toBe("missing");
  });

  it("accepts an annotated or lightweight tag already on the commit", () => {
    const root = gitRepo();
    git(root, ["tag", "-a", "v1.2.3", "-m", "v1.2.3"]);
    git(root, ["tag", "v1.2.4"]);
    expect(tagState(root, "v1.2.3", head(root))).toBe("at-commit");
    expect(tagState(root, "v1.2.4", head(root))).toBe("at-commit");
  });

  it("fails on a tag at another commit", () => {
    const root = gitRepo();
    git(root, ["tag", "-a", "v1.2.3", "-m", "v1.2.3"]);
    const old = head(root);
    advance(root);
    expect(() => tagState(root, "v1.2.3", head(root))).toThrow(/never moved/);
    expect(tagState(root, "v1.2.3", old)).toBe("at-commit");
  });

  it("fails on a tag that exists but isn't on a commit", () => {
    const root = gitRepo();
    git(root, ["tag", "v1.2.3", `${head(root)}^{tree}`]);
    expect(() => tagState(root, "v1.2.3", head(root))).toThrow(
      /doesn't point at a commit/,
    );
  });

  it("fails on a tag that isn't a stable version or a commit that doesn't exist", () => {
    const root = gitRepo();
    expect(() => tagState(root, "v1.2.3-alpha.1", head(root))).toThrow(
      /not a stable/,
    );
    expect(() => tagState(root, "1.2.3", head(root))).toThrow(/not a stable/);
    expect(() => tagState(root, "v1.2.3", "deadbeef")).toThrow(
      /isn't a commit/,
    );
  });

  it("runs as a command", () => {
    const root = gitRepo();
    expect(run(root, ["tag-check", "v1.2.3", head(root)])).toBe("missing");
    expect(() => run(root, ["tag-check", "v1.2.3"])).toThrow(/needs a commit/);
  });
});
