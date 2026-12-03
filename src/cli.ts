/** The repo-cortex command line. Node's parseArgs is enough while the commands are this simple (decision 0008). */
import { parseArgs } from "node:util";
import { check, fails, format } from "./check.ts";
import { dirFlag, init, snippet } from "./init.ts";
import { newDecision } from "./decision.ts";
import { STATUSES, isStatus } from "./decision-model.ts";
import { UsageError } from "./errors.ts";
import { formatList, list } from "./list.ts";
import { installSkills } from "./skill.ts";
import { resolveDir } from "./repo.ts";

export { UsageError };

const HELP = `repo-cortex: keep the why behind a repo where a fresh session can find it.

Usage: repo-cortex <command> [options]

Commands:
  init                 Scaffold a cortex folder from the templates. Never overwrites without --force.
      --repo <owner/name>    GitHub repo for the live-status commands (default: the origin remote)
      --project <number>     GitHub project board number, for its live-status command
      --public | --private   Whether the repo is public (adds the "this repo is public" rule)
      --milestones           Add milestones/, one file per active milestone
      --related              Add related-projects.md, for projects around this one and what's private
      --force                Overwrite files that exist
  check                Check the cortex: front matter, links, paths, the index, decisions, staleness.
      --json                 Print the problems as JSON
      --main-ref <ref>       The ref that counts as merged (default: origin/main)
      --stale-days <n>       Warn when now.md is this many days older than the last commit (default: 21)
      --strict               Fail on warnings too, except the ones marked (info) (for CI)
  decision "<title>"   Start a new decision file with the next number.
      --status <status>      proposed (default), accepted or rejected
      --decided-by <who>     "owner", "owner, on a recommendation", or a name (default: a TODO to fill in)
      --supersedes <number>  The decision this one replaces; marked superseded when this one is accepted
  list                 Print each file's summary, and each decision's status.
      --decisions            Only decisions
      --status <status>      Only decisions with this status
      --json                 Print JSON
  snippet              Print the paragraph to add to CLAUDE.md or AGENTS.md.
  skill                Install the build-cortex skill into .claude/skills/.
      --global               Install into ~/.claude/skills/ instead
      --force                Replace an installed copy

Options for every command:
  --dir <path>         The cortex folder (default: $CORTEX_DIR, else cortex)
  -C <path>            Run as if in this directory (default: the current one)
  -h, --help           Show this help

Exit codes: 0 ok, 1 the check failed, 2 a usage error, 70 a bug in repo-cortex.
`;

const OPTIONS = {
  dir: { type: "string" },
  C: { type: "string", short: "C" },
  help: { type: "boolean", short: "h" },
  json: { type: "boolean" },
  repo: { type: "string" },
  project: { type: "string" },
  public: { type: "boolean" },
  private: { type: "boolean" },
  milestones: { type: "boolean" },
  related: { type: "boolean" },
  force: { type: "boolean" },
  "main-ref": { type: "string" },
  "stale-days": { type: "string" },
  strict: { type: "boolean" },
  status: { type: "string" },
  "decided-by": { type: "string" },
  supersedes: { type: "string" },
  decisions: { type: "boolean" },
  global: { type: "boolean" },
} as const;
type Flag = keyof typeof OPTIONS;

const COMMON = new Set<Flag>(["dir", "C", "help"]);
/** The flags each command takes, beside the common ones. Anything else is a mistake, not a no-op. */
const COMMAND_FLAGS: Record<string, Flag[]> = {
  init: [
    "repo",
    "project",
    "public",
    "private",
    "milestones",
    "related",
    "force",
  ],
  check: ["json", "main-ref", "stale-days", "strict"],
  decision: ["status", "decided-by", "supersedes"],
  list: ["decisions", "status", "json"],
  snippet: [],
  skill: ["global", "force"],
};

/** Run the CLI and return its exit code: 0 ok, 1 the check failed. A usage error is thrown as UsageError (exit 2). */
export function main(argv: string[]): number {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: OPTIONS,
    });
  } catch (err) {
    throw new UsageError(err instanceof Error ? err.message : String(err));
  }
  const { values: v, positionals } = parsed;
  const [command, ...rest] = positionals;
  if (command === "help" || v.help) {
    process.stdout.write(HELP);
    return 0;
  }
  if (!command) {
    process.stderr.write(HELP);
    throw new UsageError("Name a command.");
  }
  const allowed = COMMAND_FLAGS[command];
  if (!allowed)
    throw new UsageError(
      `Unknown command "${command}". Run repo-cortex --help.`,
    );
  const stray = (Object.keys(v) as Flag[]).filter(
    (f) => !COMMON.has(f) && !allowed.includes(f),
  );
  if (stray.length)
    throw new UsageError(
      `${command} doesn't take ${stray.map((f) => (f.length > 1 ? `--${f}` : `-${f}`)).join(", ")}.`,
    );
  if (command !== "decision" && rest.length)
    throw new UsageError(
      `${command} takes no arguments, but got ${rest.join(" ")}. To check another folder, use -C <path> or --dir <path>.`,
    );
  const root = v.C ?? process.cwd();
  const dir = resolveDir(root, v.dir);

  switch (command) {
    case "init": {
      if (v.public && v.private)
        throw new UsageError("Pick one of --public and --private.");
      const { written, skipped, agentDoc } = init({
        root,
        dir,
        repo: v.repo,
        project: v.project,
        visibility: v.public ? "public" : v.private ? "private" : null,
        milestones: v.milestones,
        related: v.related,
        force: v.force,
      });
      for (const f of written) console.log(`wrote   ${f}`);
      for (const f of skipped)
        console.log(`kept    ${f} (exists; --force to overwrite)`);
      console.log(`
Next:
  1. Fill in every TODO(cortex) marker. The build-cortex skill walks through it (repo-cortex skill).
  2. Add this to ${agentDoc ?? "CLAUDE.md or AGENTS.md"}:

${snippet(dir)}
  3. Run repo-cortex check${dirFlag(dir)} until it's clean, and add it to CI.`);
      return 0;
    }
    case "check": {
      const raw = v["stale-days"];
      if (raw !== undefined && !/^\d+$/.test(raw))
        throw new UsageError(
          "--stale-days takes a whole number of days, like 21.",
        );
      const { problems } = check({
        root,
        dir,
        mainRef: v["main-ref"],
        staleDays: raw === undefined ? undefined : Number(raw),
      });
      console.log(
        v.json ? JSON.stringify(problems, null, 2) : format(problems),
      );
      return fails(problems, v.strict) ? 1 : 0;
    }
    case "decision": {
      const { file, superseded } = newDecision({
        root,
        dir,
        title: rest.join(" "),
        status: v.status,
        decidedBy: v["decided-by"],
        supersedes: v.supersedes,
      });
      console.log(`wrote   ${file}`);
      if (superseded) console.log(`marked  ${superseded} superseded`);
      else if (v.supersedes)
        console.log(
          `It supersedes ${v.supersedes} once it's accepted. Then set the old one's status: superseded and superseded-by (check says so).`,
        );
      console.log(
        "Fill in its TODO(cortex) markers. Leave it proposed until the owner accepts it.",
      );
      return 0;
    }
    case "list": {
      if (v.status !== undefined && !isStatus(v.status))
        throw new UsageError(`--status must be one of ${STATUSES.join(", ")}.`);
      const entries = list({
        root,
        dir,
        status: v.status,
        decisionsOnly: v.decisions || v.status !== undefined,
      });
      console.log(
        v.json
          ? JSON.stringify(entries, null, 2)
          : formatList(entries, dir) || "Nothing found.",
      );
      return 0;
    }
    case "snippet":
      process.stdout.write(snippet(dir));
      return 0;
    case "skill": {
      const { installed, skipped, target } = installSkills({
        root,
        global: v.global,
        force: v.force,
      });
      for (const s of installed) console.log(`installed ${s} in ${target}`);
      for (const s of skipped)
        console.log(`kept      ${s} in ${target} (exists; --force to replace)`);
      return 0;
    }
    default:
      throw new UsageError(`Unknown command "${command}".`);
  }
}
