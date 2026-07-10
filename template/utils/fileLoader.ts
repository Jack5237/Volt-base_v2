import type { Stats } from "node:fs";
import { stat as statAsync } from "node:fs/promises";
import { isAbsolute, resolve } from "node:path";

/** Recursively discovers source modules. Only a genuinely absent optional directory is ignored. */
export async function loadFiles(dir: string): Promise<string[]> {
  const absolutePath = isAbsolute(dir) ? dir : resolve(process.cwd(), dir);
  let info: Stats;
  try {
    info = await statAsync(absolutePath);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw new Error(`Unable to inspect module directory: ${absolutePath}`, { cause: error });
  }
  if (!info.isDirectory()) throw new Error(`Module path is not a directory: ${absolutePath}`);

  const files: string[] = [];
  try {
    for await (const file of new Bun.Glob("**/*.{ts,js}").scan({ cwd: absolutePath })) {
      if (!file.endsWith(".test.ts") && !file.endsWith(".test.js"))
        files.push(resolve(absolutePath, file));
    }
  } catch (error) {
    throw new Error(`Unable to scan module directory: ${absolutePath}`, { cause: error });
  }
  return files.sort((a, b) => a.localeCompare(b));
}
