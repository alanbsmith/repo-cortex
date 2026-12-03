/**
 * The scaffold's templates. `{{name}}` is replaced by a value. `<!-- if:flag -->` and `<!-- endif:flag -->`
 * keep or drop what's between them: on lines of their own they wrap whole lines (and may nest);
 * inside a line they wrap part of that line.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { packageDir } from "./package-dir.ts";

export const TEMPLATES = join(packageDir, "templates");

export type TemplateVars = Record<
  string,
  string | number | boolean | null | undefined
>;

const LINE_MARKER = /^\s*<!-- (if|endif):(\w+) -->\s*$/;
const INLINE_BLOCK = /<!-- if:(\w+) -->([\s\S]*?)<!-- endif:\1 -->/g;

/** Render a template. Truthy values also count as flags. */
export function render(text: string, vars: TemplateVars): string {
  const on = (flag: string) => Boolean(vars[flag]);
  const out: string[] = [];
  const stack: string[] = [];
  for (const line of text.split("\n")) {
    const m = line.match(LINE_MARKER);
    if (m) {
      const [, kind, flag] = m as [string, string, string];
      if (kind === "if") stack.push(flag);
      else if (stack.pop() !== flag)
        throw new Error(
          `Template: <!-- endif:${flag} --> doesn't close the last open block.`,
        );
      continue;
    }
    if (stack.every(on)) out.push(line);
  }
  if (stack.length)
    throw new Error(`Template: <!-- if:${stack.at(-1)} --> is never closed.`);
  let result = out.join("\n");
  let prev: string;
  do {
    prev = result;
    result = result.replace(INLINE_BLOCK, (_, flag: string, inner: string) =>
      on(flag) ? inner : "",
    );
  } while (result !== prev);
  return result.replace(/\{\{(\w+)\}\}/g, (whole, key: string) => {
    const v = vars[key];
    return v === undefined || v === null ? whole : String(v);
  });
}

/** Read a file under templates/. */
export const readTemplate = (rel: string): string =>
  readFileSync(join(TEMPLATES, rel), "utf8");
