/** `repo-cortex decision`: start a new decision file, and mark the one it supersedes once it's accepted. */
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parse, setKeys } from "./frontmatter.ts";
import {
  STATUSES,
  decisionNumber,
  decisionsDir,
  isStatus,
  normalizeNumber,
} from "./decision-model.ts";
import { UsageError } from "./errors.ts";
import { readTemplate, render } from "./template.ts";
import { isDate, slugify, today } from "./repo.ts";

export interface DecisionOptions {
  root: string;
  dir: string;
  title: string;
  status?: string;
  /** Who decided. Left as a TODO(cortex) marker when not given, so the check asks for it. */
  decidedBy?: string;
  supersedes?: string;
  date?: string;
}

export function newDecision({
  root,
  dir,
  title,
  status = "proposed",
  decidedBy = "TODO(cortex): owner, or owner, on a recommendation",
  supersedes,
  date = today(),
}: DecisionOptions): { file: string; superseded: string | null } {
  if (!title.trim())
    throw new UsageError(
      'Give the decision a title: what was decided, like "Use pnpm over npm".',
    );
  if (!isStatus(status))
    throw new UsageError(`--status must be one of ${STATUSES.join(", ")}.`);
  if (status === "superseded")
    throw new UsageError(
      "A new decision can't start superseded. Write the one that replaces it with --supersedes.",
    );
  if (!isDate(date)) throw new UsageError(`${date} isn't a YYYY-MM-DD date.`);
  if (!existsSync(join(root, dir, "README.md")))
    throw new UsageError(
      `No cortex at ${dir}/. Run \`repo-cortex init\` first, or pass --dir.`,
    );
  const folder = decisionsDir(dir);
  const existing = existsSync(join(root, folder))
    ? readdirSync(join(root, folder)).filter((f) => decisionNumber(f))
    : [];
  const number = String(
    existing.reduce((max, f) => Math.max(max, Number(decisionNumber(f))), 0) +
      1,
  ).padStart(4, "0");

  // Work out every change before writing anything, so a refusal leaves no half-written state.
  let old: { file: string; updated: string } | null = null;
  if (supersedes !== undefined) {
    const want = normalizeNumber(supersedes);
    const name = existing.find((f) => decisionNumber(f) === want);
    if (!name)
      throw new UsageError(
        `No decision ${supersedes} to supersede in ${folder}/.`,
      );
    const path = join(root, folder, name);
    const text = readFileSync(path, "utf8");
    const data = parse(text).data;
    if (!data)
      throw new UsageError(
        `${folder}/${name} has no front matter, so it can't be marked superseded. Fix it first.`,
      );
    if (data.status === "superseded")
      throw new UsageError(
        `${folder}/${name} is already superseded by ${data["superseded-by"]}. Supersede that one instead.`,
      );
    old = {
      file: `${folder}/${name}`,
      // The one edit an old decision allows: its front matter says it was replaced. Its text stays.
      // superseded-by is quoted like supersedes, so a YAML reader keeps the zeros.
      updated:
        status === "accepted"
          ? setKeys(text, {
              status: "superseded",
              "superseded-by": `"${number}"`,
            })
          : text,
    };
  }

  const file = `${folder}/${number}-${slugify(title) || "decision"}.md`;
  if (existsSync(join(root, file)))
    throw new UsageError(`${file} already exists.`);
  writeFileSync(
    join(root, file),
    render(readTemplate("decision.md"), {
      number,
      title: title.trim(),
      status,
      decidedBy,
      date,
      supersedes: old ? `"${old.file.split("/").pop()!.slice(0, 4)}"` : null,
    }),
  );
  if (old && status === "accepted")
    writeFileSync(join(root, old.file), old.updated);
  return { file, superseded: old && status === "accepted" ? old.file : null };
}
