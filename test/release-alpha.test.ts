import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { alphaVersion, run, setVersion } from "../scripts/release.ts";
import { commit, git, read, tempDir, write } from "./helpers.ts";

/** A repo with a commit tagged `tag`. */
function repo(tag = "v0.1.0"): string {
  const root = tempDir();
  git(root, ["init", "-q", "-b", "main"]);
  write(root, "package.json", '{\n  "version": "0.1.0"\n}\n');
  commit(root, "init");
  if (tag) git(root, ["tag", tag]);
  return root;
}

function advance(root: string, tag = "", file = "n"): void {
  write(root, file, String(Math.random()));
  commit(root);
  if (tag) git(root, ["tag", tag]);
}

describe("alphaVersion", () => {
  it("is the next minor with the commit count", () => {
    const root = repo();
    expect(alphaVersion(root)).toBe("0.2.0-alpha.0");
    advance(root);
    advance(root);
    expect(alphaVersion(root)).toBe("0.2.0-alpha.2");
  });

  it("goes up on each commit and never repeats", () => {
    const root = repo();
    const seen = new Set<string>();
    for (let i = 0; i < 5; i++) {
      advance(root);
      seen.add(alphaVersion(root));
    }
    expect(seen.size).toBe(5);
  });

  it("ignores alpha tags and takes the highest stable tag", () => {
    const root = repo();
    advance(root, "v0.2.0-alpha.1");
    advance(root, "v0.1.9");
    advance(root, "v0.1.10");
    expect(alphaVersion(root)).toBe("0.2.0-alpha.3");
  });

  it("counts from the minor's .0 tag, so a patch tag doesn't restart it", () => {
    const root = repo("v0.2.0");
    advance(root);
    const before = alphaVersion(root);
    expect(before).toBe("0.3.0-alpha.1");
    advance(root, "v0.2.1");
    expect(alphaVersion(root)).toBe("0.3.0-alpha.2");
  });

  it("counts a merged-in patch tag forward without repeating", () => {
    const root = repo("v0.2.0");
    git(root, ["switch", "-q", "-c", "alpha"]);
    advance(root);
    const seen = [alphaVersion(root)];
    git(root, ["switch", "-q", "main"]);
    advance(root, "v0.2.1", "patch");
    git(root, ["switch", "-q", "alpha"]);
    git(root, ["merge", "-q", "--no-edit", "main"]);
    seen.push(alphaVersion(root));
    advance(root);
    seen.push(alphaVersion(root));
    expect(new Set(seen).size).toBe(3);
    expect(seen[1]).toBe("0.3.0-alpha.3");
  });

  it("fails when the minor's .0 tag is missing, so no version repeats", () => {
    const root = repo("v0.2.0");
    git(root, ["tag", "-d", "v0.2.0"]);
    git(root, ["tag", "v0.2.1"]);
    expect(() => alphaVersion(root)).toThrow("v0.2.0 is missing");
  });

  it("never repeats a version when the .0 tag is missing (regression)", () => {
    const root = repo("");
    git(root, ["switch", "-q", "-c", "alpha"]);
    advance(root, "v0.2.1");
    const outcomes: string[] = [];
    const record = () => {
      try {
        outcomes.push(alphaVersion(root));
      } catch (error) {
        outcomes.push(`error: ${(error as Error).message}`);
      }
    };
    git(root, ["switch", "-q", "main"]);
    advance(root, "", "fix");
    git(root, ["switch", "-q", "alpha"]);
    git(root, ["merge", "-q", "--no-edit", "main"]);
    record();
    advance(root, "v0.2.2");
    record();
    const versions = outcomes.filter((o) => !o.startsWith("error"));
    expect(new Set(versions).size).toBe(versions.length);
    expect(outcomes.every((o) => o.includes("v0.2.0 is missing"))).toBe(true);
  });

  it("fails with no stable tag", () => {
    const root = repo("v0.2.0-alpha.1");
    expect(() => alphaVersion(root)).toThrow("no stable v* tag");
  });

  it("refuses a shallow clone", () => {
    const origin = repo();
    advance(origin);
    advance(origin);
    const clone = tempDir();
    execFileSync("git", [
      "clone",
      "-q",
      "--depth",
      "1",
      `file://${origin}`,
      clone,
    ]);
    expect(() => alphaVersion(clone)).toThrow("shallow clone");
  });

  it("says when it isn't a git repository", () => {
    expect(() => alphaVersion(tempDir())).toThrow("isn't a git repository");
  });

  it("leaves git status clean", () => {
    const root = repo();
    advance(root);
    run(root, ["alpha-version"]);
    expect(git(root, ["status", "--porcelain"]).toString()).toBe("");
  });
});

const set = (text: string, version = "0.2.0-alpha.3"): string => {
  const root = tempDir();
  write(root, "package.json", text);
  run(root, ["set-version", version]);
  return read(root, "package.json");
};

describe("set-version", () => {
  it("changes only the version", () => {
    const text =
      '{\n\t"name": "x",\n\t"version": "0.1.0",\n\t"engines": { "node": ">=24" }\n}\n';
    expect(set(text)).toBe(text.replace('"0.1.0"', '"0.2.0-alpha.3"'));
  });

  it("skips a nested version that comes first", () => {
    const text =
      '{\n  "a": {\n  "version": "9"\n  },\n  "list": [{ "version": "8" }],\n  "version": "0.1.0"\n}\n';
    expect(set(text)).toBe(text.replace('"0.1.0"', '"0.2.0-alpha.3"'));
  });

  it("handles compact JSON", () => {
    expect(set('{"name":"x","version":"1.0.0"}')).toBe(
      '{"name":"x","version":"0.2.0-alpha.3"}',
    );
  });

  it("keeps CRLF line endings", () => {
    const text =
      '{\r\n\t"name": "a \\"version\\"",\r\n\t"version" : "1.0.0"\r\n}\r\n';
    expect(set(text)).toBe(text.replace('"1.0.0"', '"0.2.0-alpha.3"'));
  });

  it("rejects a value that isn't semver", () => {
    const root = tempDir();
    write(root, "package.json", '{ "version": "0.1.0" }\n');
    expect(() => setVersion(root, "0.2")).toThrow("is not semver");
    expect(() => run(root, ["set-version"])).toThrow("needs a version");
    expect(read(root, "package.json")).toBe('{ "version": "0.1.0" }\n');
  });
});
