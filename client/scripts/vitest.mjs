/**
 * Thin wrapper around the Vitest CLI.
 *
 * On Windows, a working directory with a lowercase drive letter (e.g. `e:\...`, which is
 * what VS Code terminals use) makes Vitest load itself twice and every suite fails with
 * "Cannot read properties of undefined (reading 'config')". Normalize it first.
 */
import path from "node:path";
import {pathToFileURL} from "node:url";

let cwd = process.cwd();

if (process.platform === "win32" && /^[a-z]:/.test(cwd)) {
  cwd = cwd[0].toUpperCase() + cwd.slice(1);
  process.chdir(cwd);
}

await import(pathToFileURL(path.join(cwd, "node_modules", "vitest", "vitest.mjs")).href);
