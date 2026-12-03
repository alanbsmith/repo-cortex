/** `repo-cortex list`: every file's summary, so a session can choose what to open without opening it. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "./frontmatter.ts";
import { isDecisionPath } from "./decision-model.ts";
import { markdownFiles } from "./repo.ts";

export interface ListEntry {
  file: string;
  summary: string;
  status?: string;
  updated?: string;
  supersededBy?: string;
}

export function list({
  root,
  dir,
  status,
  decisionsOnly = false,
}: {
  root: string;
  dir: string;
  status?: string;
  decisionsOnly?: boolean;
}): ListEntry[] {
  return markdownFiles(root, join(root, dir))
    .filter((f) => !decisionsOnly || isDecisionPath(dir, f))
    .map((file) => {
      const data = parse(readFileSync(join(root, file), "utf8")).data ?? {};
      const entry: ListEntry = {
        file,
        summary: String(data.summary ?? "(no summary)"),
      };
      if (data.status) entry.status = String(data.status);
      if (data.updated) entry.updated = String(data.updated);
      if (data["superseded-by"])
        entry.supersededBy = String(data["superseded-by"]);
      return entry;
    })
    .filter((e) => !status || e.status === status);
}

export function formatList(entries: ListEntry[], dir: string): string {
  return entries
    .map((e) => {
      const tag = e.status
        ? ` [${e.status}${e.supersededBy ? ` by ${e.supersededBy}` : ""}]`
        : "";
      return `${e.file.slice(dir.length + 1)}${tag}\n    ${e.summary}`;
    })
    .join("\n");
}
