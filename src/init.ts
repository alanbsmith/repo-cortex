/** `repo-cortex init`: scaffold a cortex from the templates. Never overwrites a file unless asked. */
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import {
  TEMPLATES,
  type TemplateVars,
  readTemplate,
  render,
} from "./template.ts";
import { decisionNumber, decisionsDir } from "./decision-model.ts";
import { UsageError } from "./errors.ts";
import { pinnedCli } from "./pin.ts";
import { DEFAULT_DIR, originRepo, toPosix, today } from "./repo.ts";

export interface InitOptions {
  root: string;
  dir: string;
  /** owner/name. Undefined reads the origin remote; null means no GitHub repo. */
  repo?: string | null;
  project?: string | number | null;
  visibility?: "public" | "private" | null;
  milestones?: boolean;
  related?: boolean;
  force?: boolean;
  date?: string;
  /** The CLI version the written commands pin. Defaults to this package's. */
  version?: string;
}

export interface InitResult {
  written: string[];
  skipped: string[];
  /** The agent instructions file found at the root, if any. */
  agentDoc: string | null;
}

/** ` --dir <dir>` when the cortex isn't where every command looks by default, so copied commands find it. */
export const dirFlag = (dir: string): string =>
  dir === DEFAULT_DIR ? "" : ` --dir ${dir}`;

export function init(opts: InitOptions): InitResult {
  const { root, dir, force = false } = opts;
  const repo = opts.repo === undefined ? originRepo(root) : opts.repo;
  if (repo !== null && !/^[\w.-]+\/[\w.-]+$/.test(repo))
    throw new UsageError(
      `--repo takes owner/name, like acme/widget, not ${repo}.`,
    );
  if (opts.project != null && !repo)
    throw new UsageError(
      "--project needs a GitHub repo: pass --repo owner/name, or add an origin remote.",
    );
  const [owner, name] = repo ? repo.split("/") : [null, basename(root)];
  const agentDoc =
    ["CLAUDE.md", "AGENTS.md"].find((f) => existsSync(join(root, f))) ?? null;
  const vars: TemplateVars = {
    dir,
    dirFlag: dirFlag(dir),
    cli: pinnedCli(opts.version),
    date: opts.date ?? today(),
    repo,
    owner,
    name,
    project: opts.project ?? null,
    github: Boolean(repo),
    public: opts.visibility === "public",
    notPublic: opts.visibility !== "public",
    milestones: Boolean(opts.milestones),
    related: Boolean(opts.related),
    // The link from the cortex's README to the agent instructions file, wherever the cortex sits.
    agentDocLink: agentDoc
      ? toPosix(relative(join(root, dir), join(root, agentDoc)))
      : null,
    agentDoc,
    hasAgentDoc: Boolean(agentDoc),
    noAgentDoc: !agentDoc,
  };

  // A cortex that already has decisions keeps its own numbering: 0001 would collide.
  const decisionsPath = join(root, decisionsDir(dir));
  const hasDecisions =
    existsSync(decisionsPath) &&
    readdirSync(decisionsPath).some((f) => decisionNumber(f));
  const want = templateFiles(join(TEMPLATES, "cortex")).filter((f) => {
    if (f.startsWith("milestones/")) return vars.milestones;
    if (f === "related-projects.md") return vars.related;
    if (f.startsWith("decisions/")) return !hasDecisions;
    return true;
  });

  const written: string[] = [];
  const skipped: string[] = [];
  if (hasDecisions) skipped.push(`${decisionsDir(dir)}/0001-keep-a-cortex.md`);
  for (const rel of want) {
    const target = join(root, dir, rel);
    const shown = toPosix(join(dir, rel));
    if (existsSync(target) && !force) {
      skipped.push(shown);
      continue;
    }
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(
      target,
      render(readTemplate(`cortex/${rel}`), vars).replace(/\n{3,}/g, "\n\n"),
    );
    written.push(shown);
  }
  return { written, skipped, agentDoc };
}

function templateFiles(abs: string, base = abs): string[] {
  return readdirSync(abs, { withFileTypes: true })
    .flatMap((e) =>
      e.isDirectory()
        ? templateFiles(join(abs, e.name), base)
        : [toPosix(relative(base, join(abs, e.name)))],
    )
    .toSorted();
}

/** The paragraph to add to CLAUDE.md or AGENTS.md. */
export const snippet = (dir: string, version?: string): string =>
  render(readTemplate("snippet.md"), {
    dir,
    dirFlag: dirFlag(dir),
    cli: pinnedCli(version),
  });
