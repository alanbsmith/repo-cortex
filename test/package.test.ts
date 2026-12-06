// Packs repo-cortex and installs the tarball, as a user would. It runs `pnpm pack` (which rebuilds dist/) and
// `npm install`, so it takes several seconds. Set REPO_CORTEX_SKIP_PACKAGE_TEST (to anything, even empty) to skip it.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { tempDir } from "./helpers.ts";

const SLOW = 120_000;
// Vitest's timeouts can't interrupt a synchronous child process, so each call has its own, shorter one. The
// hook runs pack, tar and npm in turn, and the test runs the CLI four times.
const PACK_MS = 50_000;
const TAR_MS = 10_000;
const INSTALL_MS = 50_000;
const CLI_MS = 20_000;
const root = fileURLToPath(new URL("..", import.meta.url));

// Every file the tarball holds. `dist/` has one file per file in `src/`.
const ALLOWLIST = [
  "LICENSE",
  "README.md",
  "bin/repo-cortex.js",
  "dist/check.js",
  "dist/cli.js",
  "dist/decision-model.js",
  "dist/decision.js",
  "dist/errors.js",
  "dist/frontmatter.js",
  "dist/init.js",
  "dist/list.js",
  "dist/package-dir.js",
  "dist/pin.js",
  "dist/repo.js",
  "dist/skill.js",
  "dist/template.js",
  "package.json",
  "skills/build-cortex/SKILL.md",
  "skills/build-cortex/references/connectome.md",
  "skills/build-cortex/references/files.md",
  "skills/build-cortex/references/interview.md",
  "skills/build-cortex/references/rules.md",
  "templates/cortex/README.md",
  "templates/cortex/decisions/0001-keep-a-cortex.md",
  "templates/cortex/glossary.md",
  "templates/cortex/milestones/README.md",
  "templates/cortex/now.md",
  "templates/cortex/open-questions.md",
  "templates/cortex/related-projects.md",
  "templates/decision.md",
  "templates/snippet.md",
];

describe.skipIf(process.env.REPO_CORTEX_SKIP_PACKAGE_TEST !== undefined)(
  "the packed package",
  () => {
    let tarballFiles: string[];
    let bin: string;
    let installDir: string;

    const run = (args: string[]) =>
      execFileSync(bin, args, {
        cwd: installDir,
        encoding: "utf8",
        timeout: CLI_MS,
      });

    beforeAll(() => {
      const packDir = tempDir();
      execFileSync("pnpm", ["pack", "--pack-destination", packDir], {
        cwd: root,
        stdio: "pipe",
        timeout: PACK_MS,
      });
      const tarball = join(
        packDir,
        readdirSync(packDir).find((f) => f.endsWith(".tgz")) ?? "",
      );
      tarballFiles = execFileSync("tar", ["-tzf", tarball], {
        encoding: "utf8",
        timeout: TAR_MS,
      })
        .split("\n")
        .filter(Boolean)
        .map((f) => f.replace(/^package\//, ""))
        .toSorted();

      installDir = tempDir();
      writeFileSync(
        join(installDir, "package.json"),
        '{"name":"install-test","private":true}\n',
      );
      execFileSync("npm", ["install", "--no-audit", "--no-fund", tarball], {
        cwd: installDir,
        stdio: "pipe",
        timeout: INSTALL_MS,
      });
      bin = join(installDir, "node_modules/.bin/repo-cortex");
    }, SLOW);

    it("holds exactly the files on the allowlist", () => {
      expect(tarballFiles).toEqual(ALLOWLIST.toSorted());
    });

    it("installs and runs as a user would", { timeout: SLOW }, () => {
      const repo = join(installDir, "repo");
      expect(run(["--help"])).toContain("repo-cortex");
      run(["init", "-C", repo, "--private"]);
      run(["check", "-C", repo]);
      run(["skill", "-C", repo]);
      expect(
        existsSync(join(repo, ".claude/skills/build-cortex/SKILL.md")),
      ).toBe(true);
    });
  },
);
