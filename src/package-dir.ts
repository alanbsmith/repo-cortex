import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** The package root. This file sits in src/ in a checkout and in dist/ when installed, one level down either way. */
export const packageDir = join(dirname(fileURLToPath(import.meta.url)), "..");
