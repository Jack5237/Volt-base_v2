type PackFile = { path: string; mode?: number };
type PackResult = { files?: PackFile[] };

const pack = Bun.spawnSync(["npm", "pack", "--dry-run", "--ignore-scripts", "--json"]);
if (!pack.success) {
  process.stderr.write(pack.stderr);
  throw new Error(`npm pack --dry-run failed with exit code ${pack.exitCode}.`);
}

let result: PackResult[];
try {
  result = JSON.parse(pack.stdout.toString()) as PackResult[];
} catch (error) {
  throw new Error("npm pack returned invalid JSON.", { cause: error });
}

const files = result[0]?.files ?? [];
const paths = new Set(files.map(({ path }) => path));
const required = [
  "LICENSE",
  "README.md",
  "SECURITY.md",
  "bin/cli.js",
  "bin/create.ts",
  "template/.env.example",
  "template/.github/workflows/ci.yml",
  "template/README.md",
  "template/bun.lock",
  "template/bot/loaders/loaders.test.ts",
  "template/package.json",
  "template/tsconfig.json",
];

const missing = required.filter((path) => !paths.has(path));
if (missing.length > 0) {
  throw new Error(`Publish package is missing required files: ${missing.join(", ")}`);
}

const forbidden = files
  .map(({ path }) => path)
  .filter(
    (path) =>
      path.includes("node_modules/") ||
      /(^|\/)\.env$/.test(path) ||
      /(^|\/)(coverage|dist|tmp)(\/|$)/.test(path),
  );
if (forbidden.length > 0) {
  throw new Error(`Publish package contains forbidden files: ${forbidden.join(", ")}`);
}

const cli = files.find(({ path }) => path === "bin/cli.js");
if (!cli) {
  throw new Error("Publish package does not contain bin/cli.js.");
}
if (((cli.mode ?? 0) & 0o111) === 0) {
  throw new Error("bin/cli.js is not executable in the publish package.");
}

console.log(`Publish package contents verified (${files.length} files).`);
