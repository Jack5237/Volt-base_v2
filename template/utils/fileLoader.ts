import path from "path";
import fs from "fs";

// Bun supports glob natively mostly, but safe to use simple recursive readdir or bun's Glob
// We will use Bun's specific features where possible or standard fs

export async function loadFiles(dir: string): Promise<string[]> {
  const absolutePath = path.resolve(process.cwd(), dir);

  if (!fs.existsSync(absolutePath)) {
    return [];
  }

  const glob = new Bun.Glob("**/*.{ts,js}");
  const files: string[] = [];

  for await (const file of glob.scan({ cwd: absolutePath })) {
    files.push(path.join(absolutePath, file));
  }

  return files;
}
