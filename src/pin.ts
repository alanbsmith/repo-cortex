/** The CLI version a skill or a cortex names in its `npx` commands, so a later release can't change what they call. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { packageDir } from "./package-dir.ts";

export const packageVersion: string = JSON.parse(
  readFileSync(join(packageDir, "package.json"), "utf8"),
).version;

const SEMVER =
  /^(\d+)\.(\d+)\.(\d+)(-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;

/**
 * The npm range that holds back what decision 0013 calls breaking. In 0.x a minor may break, so
 * 0.1.4 gives `0.1` (>=0.1.0 <0.2.0); from 1.0 only a major does, so 1.4.2 gives `1`. Neither has a `^`, which
 * some shells treat as special. A prerelease gets itself, without build metadata: a range such as `0.2`
 * doesn't match `0.2.0-alpha.3`. Build metadata never changes the range.
 */
export function versionRange(version: string): string {
  const m = version.match(SEMVER);
  if (!m)
    throw new Error(`"${version}" isn't a valid semantic version, like 0.1.0.`);
  const [, major, minor, patch, prerelease] = m;
  if (prerelease) return `${major}.${minor}.${patch}${prerelease}`;
  return major === "0" ? `${major}.${minor}` : major!;
}

/** `npx repo-cortex@<range>`: the command that installs and runs a CLI this version can stand behind. */
export const pinnedCli = (version: string = packageVersion): string =>
  `npx repo-cortex@${versionRange(version)}`;

/**
 * Replace each unpinned `npx repo-cortex` command in some Markdown. A command ends at whitespace, the end of
 * the line, a backtick or a quote; `npx repo-cortex.tgz`, `npx repo-cortex/bin/x.js` and other mentions stay.
 */
export const pinCommands = (
  markdown: string,
  version: string = packageVersion,
): string =>
  markdown.replace(/\bnpx repo-cortex(?=\s|$|[`"'])/gm, () =>
    pinnedCli(version),
  );
