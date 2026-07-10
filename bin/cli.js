#!/usr/bin/env bun
// @bun

// bin/create.ts
import { randomUUID } from "crypto";
import { cp, lstat, mkdir, readFile, rename, rm, writeFile } from "fs/promises";
import { isAbsolute, join, parse, resolve, sep } from "path";

class UsageError extends Error {
  exitCode = 2;
}
var HELP = `Usage: create-volt-base [project-name] [options]

Create a production-oriented Discord bot project.

Options:
  --language <ts|js>       Output language (default: ts)
  --prefix                 Enable legacy prefix commands (default)
  --no-prefix              Generate a slash-command-only bot
  --prefix-value <value>   Default prefix when prefix commands are enabled
  --output-dir <path>      Parent directory for the project (default: cwd)
  --yes                    Accept safe defaults; never prompt
  --install, --no-install  Run bun install during generation
  --git, --no-git          Initialize a Git repository
  --json                    Emit machine-readable success or error output
  --help                    Show this help
  --version                 Show the package version
`;
var RESET = "\x1B[0m";
var paint = (color) => {
  const code = Bun.color(color, "ansi-256") ?? "";
  return (value) => `${code}${value}${RESET}`;
};
var cyan = paint("cyan");
var red = paint("red");
var green = paint("green");
var RESERVED_NAMES = new Set([
  "node_modules",
  "favicon.ico",
  "con",
  "prn",
  "aux",
  "nul",
  ...Array.from({ length: 9 }, (_, index) => `com${index + 1}`),
  ...Array.from({ length: 9 }, (_, index) => `lpt${index + 1}`)
]);
function takeValue(args, index, flag) {
  const inline = args[index]?.split("=", 2)[1];
  if (inline !== undefined) {
    if (inline === "")
      throw new UsageError(`${flag} requires a value.`);
    return [inline, index];
  }
  const value = args[index + 1];
  if (!value || value.startsWith("--"))
    throw new UsageError(`${flag} requires a value.`);
  return [value, index + 1];
}
function parseArgs(args) {
  const parsed = { yes: false, json: false, help: false, version: false };
  for (let index = 0;index < args.length; index += 1) {
    const argument = args[index];
    if (!argument.startsWith("-")) {
      if (parsed.projectName)
        throw new UsageError("Only one project name may be provided.");
      parsed.projectName = argument;
      continue;
    }
    const flag = argument.split("=", 1)[0];
    switch (flag) {
      case "--help":
      case "-h":
        parsed.help = true;
        break;
      case "--version":
      case "-v":
        parsed.version = true;
        break;
      case "--yes":
      case "-y":
        parsed.yes = true;
        break;
      case "--json":
        parsed.json = true;
        break;
      case "--prefix":
        parsed.prefix = true;
        break;
      case "--no-prefix":
        parsed.prefix = false;
        break;
      case "--install":
        parsed.install = true;
        break;
      case "--no-install":
        parsed.install = false;
        break;
      case "--git":
        parsed.git = true;
        break;
      case "--no-git":
        parsed.git = false;
        break;
      case "--language": {
        const [value, nextIndex] = takeValue(args, index, "--language");
        if (value !== "ts" && value !== "js") {
          throw new UsageError(`Unsupported language ${JSON.stringify(value)}; expected ts or js.`);
        }
        parsed.language = value;
        index = nextIndex;
        break;
      }
      case "--prefix-value": {
        const [value, nextIndex] = takeValue(args, index, "--prefix-value");
        if (!value || /[\r\n\0]/u.test(value)) {
          throw new UsageError("--prefix-value must be a non-empty, single-line value.");
        }
        parsed.prefixValue = value;
        index = nextIndex;
        break;
      }
      case "--output-dir": {
        const [value, nextIndex] = takeValue(args, index, "--output-dir");
        parsed.outputDir = value;
        index = nextIndex;
        break;
      }
      default:
        throw new UsageError(`Unknown option: ${argument}`);
    }
  }
  return parsed;
}
function validatePackageName(rawName) {
  if (!rawName)
    throw new UsageError("Package name cannot be empty.");
  if (rawName !== rawName.trim()) {
    throw new UsageError("Package name cannot have leading or trailing whitespace.");
  }
  if (rawName.length > 214)
    throw new UsageError("Package name cannot exceed 214 characters.");
  if (/[\u0000-\u001f\u007f]/u.test(rawName)) {
    throw new UsageError("Package name cannot contain control characters.");
  }
  if (rawName === "." || rawName === ".." || rawName.includes("..")) {
    throw new UsageError("Package name cannot contain '..'.");
  }
  if (rawName !== rawName.toLowerCase()) {
    throw new UsageError("Package name must be lowercase.");
  }
  const pattern = "[a-z0-9][a-z0-9._~-]*";
  if (!new RegExp(`^(?:@${pattern}/)?${pattern}$`, "u").test(rawName)) {
    throw new UsageError("Package name is not a valid unencoded npm package name.");
  }
  const leafName = rawName.includes("/") ? rawName.slice(rawName.indexOf("/") + 1) : rawName;
  if (RESERVED_NAMES.has(leafName.toLowerCase())) {
    throw new UsageError(`${JSON.stringify(rawName)} is a reserved package name.`);
  }
  return rawName;
}
function validateProjectIdentity(rawName) {
  if (isAbsolute(rawName) || rawName.includes("/") || rawName.includes("\\")) {
    throw new UsageError("Project name must be a name, not a filesystem path.");
  }
  const packageName = validatePackageName(rawName);
  return { displayName: rawName, directoryName: rawName, packageName };
}
function ask(message, initial = "") {
  return (prompt(message, initial) ?? "").trim();
}
function askYesNo(message, fallback) {
  const answer = ask(`${message} ${fallback ? "(Y/n)" : "(y/N)"}`).toLowerCase();
  return answer ? answer.startsWith("y") : fallback;
}
async function resolveOptions(cli) {
  const interactive = !cli.yes && Boolean(process.stdin.isTTY && process.stdout.isTTY);
  let projectName = cli.projectName;
  let identity;
  while (true) {
    if (!projectName && interactive)
      projectName = ask("Project name?", "my-volt-bot");
    if (!projectName) {
      throw new UsageError("A project name is required.");
    }
    try {
      identity = validateProjectIdentity(projectName);
      break;
    } catch (error) {
      if (!interactive || !(error instanceof UsageError))
        throw error;
      console.error(red(`Invalid project name: ${error.message}`));
      projectName = ask("Project name?", "my-volt-bot");
    }
  }
  let language = cli.language;
  if (!language && interactive) {
    const answer = ask("Language? (ts/js)", "ts").toLowerCase();
    if (answer !== "ts" && answer !== "js")
      throw new UsageError("Language must be ts or js.");
    language = answer;
  }
  let prefix = cli.prefix;
  if (prefix === undefined && interactive)
    prefix = askYesNo("Enable prefix commands?", true);
  prefix ??= true;
  let prefixValue = cli.prefixValue;
  if (prefix && !prefixValue && interactive)
    prefixValue = ask("Default prefix?", "!") || "!";
  prefixValue ??= "!";
  let install = cli.install;
  if (install === undefined && interactive)
    install = askYesNo("Install dependencies?", false);
  let git = cli.git;
  if (git === undefined && interactive)
    git = askYesNo("Initialize Git?", false);
  return {
    identity,
    language: language ?? "ts",
    prefix,
    prefixValue,
    outputDir: resolve(cli.outputDir ?? process.cwd()),
    install: install ?? false,
    git: git ?? false,
    json: cli.json
  };
}
async function pathExists(path) {
  try {
    await lstat(path);
    return true;
  } catch (error) {
    if (error.code === "ENOENT")
      return false;
    throw error;
  }
}
async function readText(path) {
  return readFile(path, "utf8");
}
async function writeText(path, content) {
  await writeFile(path, content, "utf8");
}
function replaceRequired(content, search, replacement, file) {
  if (!content.includes(search)) {
    throw new Error(`Template contract changed: expected content was not found in ${file}.`);
  }
  return content.replace(search, replacement);
}
async function transformRequired(root, relativePath, transform) {
  const path = join(root, relativePath);
  await writeText(path, transform(await readText(path)));
}
async function removeRequired(root, relativePath) {
  const path = join(root, relativePath);
  if (!await pathExists(path)) {
    throw new Error(`Template contract changed: required path ${relativePath} does not exist.`);
  }
  await rm(path, { recursive: true, force: false });
}
async function configureEnvironment(root, prefix, prefixValue) {
  const examplePath = join(root, ".env.example");
  let content = await readText(examplePath);
  content = replaceRequired(content, "DISCORD_TOKEN=", "DISCORD_TOKEN=", ".env.example");
  content = replaceRequired(content, "PREFIX=!", `PREFIX=${prefixValue}`, ".env.example");
  if (!prefix)
    content = content.replace(/^PREFIX=.*\n?/mu, "");
  await writeText(examplePath, content);
  await writeText(join(root, ".env"), "");
  await writeText(join(root, ".gitignore"), `node_modules
.env
.DS_Store
dist
.volt-check
`);
}
async function configurePackage(root, options) {
  const path = join(root, "package.json");
  const pkg = JSON.parse(await readText(path));
  pkg.name = options.identity.packageName;
  if (!pkg.scripts.test)
    throw new Error("Template package.json must define a test script.");
  if (options.language === "js") {
    pkg.main = "index.js";
    pkg.scripts.dev = "bun --hot index.js";
    pkg.scripts.start = "bun index.js";
    pkg.scripts.deploy = "bun run scripts/deploy-commands.js";
    pkg.scripts.typecheck = "bun run scripts/check.js";
    pkg.scripts.lint = "biome lint .";
  }
  await writeText(path, `${JSON.stringify(pkg, null, 2)}
`);
}
async function makeDeployEntrypointImportSafe(root) {
  await transformRequired(root, "scripts/deploy-commands.ts", (content) => {
    if (content.includes("if (import.meta.main)"))
      return content;
    let output = replaceRequired(content, "async function main(): Promise<void> {", "export async function main(): Promise<void> {", "scripts/deploy-commands.ts");
    output = replaceRequired(output, `main()
  .then(() => process.exit(0))
  .catch((error) => {
    logger.error("Command deployment failed:", error);
    process.exit(1);
  });`, `if (import.meta.main) {
  void main()
    .then(() => process.exit(0))
    .catch((error) => {
      logger.error("Command deployment failed:", error);
      process.exit(1);
    });
}`, "scripts/deploy-commands.ts");
    return output;
  });
}
async function collectFiles(root, pattern) {
  const glob = new Bun.Glob(pattern);
  const files = [];
  for await (const relativePath of glob.scan({ cwd: root, dot: true, onlyFiles: true })) {
    files.push(relativePath);
  }
  return files.sort();
}
async function convertToJavaScript(root) {
  const transpiler = new Bun.Transpiler({ loader: "ts", target: "bun" });
  const files = await collectFiles(root, "**/*.ts");
  for (const relativePath of files) {
    const sourcePath = join(root, relativePath);
    if (relativePath.endsWith(".d.ts")) {
      await rm(sourcePath, { force: false });
      continue;
    }
    const source = await readText(sourcePath);
    const output = transpiler.transformSync(source).replaceAll(".ts", ".js").replaceAll("TypeScript", "JavaScript");
    const destination = sourcePath.replace(/\.ts$/u, ".js");
    await writeText(destination, output);
    await rm(sourcePath, { force: false });
  }
  await removeRequired(root, "tsconfig.json");
  await writeText(join(root, "scripts/check.js"), `import { rm } from "node:fs/promises";

const outputDirectory = ".volt-check";
const entrypoints = [];
for await (const file of new Bun.Glob("**/*.js").scan({ cwd: process.cwd() })) {
  if (!file.includes("node_modules/") && !/\\.(?:test|spec)\\.js$/.test(file) && file !== "scripts/check.js") {
    entrypoints.push(file);
  }
}

try {
  const result = await Bun.build({ entrypoints, outdir: outputDirectory, target: "bun" });
  if (!result.success) {
    for (const log of result.logs) console.error(log);
    throw new Error("JavaScript syntax/import validation failed.");
  }
} finally {
  await rm(outputDirectory, { recursive: true, force: true });
}
`);
  const textFiles = [
    "README.md",
    "utils/hotReload.js",
    "utils/registrar.js",
    "bot/events/ready.js"
  ];
  for (const relativePath of textFiles) {
    await transformRequired(root, relativePath, (content) => content.replaceAll(".ts", ".js").replaceAll("TypeScript", "JavaScript").replaceAll("Type Safety", "Static Checks").replace("(runs `tsc --noEmit`)", "(validates JavaScript syntax and runtime imports)").replaceAll("Typed environment", "Validated environment").replaceAll("Typed, validated", "Validated"));
  }
}
async function disablePrefixCommands(root, extension) {
  const removals = [
    "bot/prefix",
    `bot/loaders/prefix.loader.${extension}`,
    `bot/events/messageCreate.${extension}`
  ];
  for (const relativePath of removals)
    await removeRequired(root, relativePath);
  await transformRequired(root, `index.${extension}`, (content) => {
    let output = replaceRequired(content, `import { loadPrefixCommands } from "./bot/loaders/prefix.loader";
`, "", `index.${extension}`);
    output = replaceRequired(output, `  await loadPrefixCommands();
`, "", `index.${extension}`);
    return output;
  });
  await transformRequired(root, `bot/intents.${extension}`, (content) => {
    if (content.includes("PREFIX_COMMANDS_ENABLED = true")) {
      return content.replace("PREFIX_COMMANDS_ENABLED = true", "PREFIX_COMMANDS_ENABLED = false");
    }
    return [
      'import { GatewayIntentBits } from "discord.js";',
      "",
      "export const intents = [GatewayIntentBits.Guilds];",
      ""
    ].join(`
`);
  });
  await transformRequired(root, `bot/client.${extension}`, (content) => content.replace(", PrefixCommand", "").replace(`client.prefixCommands = new Collection<string, PrefixCommand>();
`, "").replace(`client.prefixCommands = new Collection();
`, "").replace(`  prefix: env.PREFIX,
`, ""));
  await transformRequired(root, `config/env.${extension}`, (content) => content.replace(`  readonly PREFIX: string;
`, "").replace(`  const prefix = optional(source, "PREFIX", "!");
  if (prefix.length < 1 || prefix.length > 10 || /[\\r\\n\\0]/.test(prefix)) {
    throw new Error("Invalid PREFIX; expected 1-10 characters without control characters.");
  }

`, "").replace(`    /** Prefix for legacy message commands. Defaults to "!". */
`, "").replace(`    PREFIX: readOptional(source, "PREFIX", "!"),
`, "").replace(`    PREFIX: prefix,
`, ""));
  await transformRequired(root, `bot/events/ready.${extension}`, (content) => content.replace("    logger.info(`Loaded ${client.prefixCommands.size} prefix commands.`);\n", ""));
  const typesPath = join(root, "types/bot.d.ts");
  if (await pathExists(typesPath)) {
    await transformRequired(root, "types/bot.d.ts", (content) => content.replace(`  Message,
`, "").replace(`  prefixCommands: Collection<string, PrefixCommand>;
`, "").replace(/export interface PrefixCommand \{[\s\S]*?\n\}\n\n/u, "").replace(`  prefix: string;
`, ""));
  }
  const reportPath = join(root, `bot/loaders/report.${extension}`);
  if (await pathExists(reportPath)) {
    await transformRequired(root, `bot/loaders/report.${extension}`, (content) => content.replace('"commands" | "prefixCommands" | "components" | "events"', '"commands" | "components" | "events"'));
  }
  await transformRequired(root, `config/env.test.${extension}`, (content) => content.replace(`      PREFIX: "!",
`, "").replace(`  expect(env.PREFIX).toBe("!"); // default
`, "").replace(`    PREFIX: "?",
`, "").replace(`  expect(env.PREFIX).toBe("?");
`, ""));
  await transformRequired(root, `bot/loaders/loaders.test.${extension}`, (content) => {
    let output = content.replace(", PrefixCommand", "").replace(`    prefixCommands: new Collection(),
`, "").replace(/\nfunction prefix\(name: string, aliases\?: string\[\]\): PrefixCommand \{[\s\S]*?\n\}\n/u, "").replace(/\ndescribe\("loadPrefixCommands idempotency", \(\) => \{[\s\S]*?\n\}\);\n/u, "");
    const prefixTestStart = output.indexOf('  test("rejects duplicate prefix aliases transactionally"');
    if (prefixTestStart !== -1) {
      const nextTest = output.indexOf('  test("component reload', prefixTestStart);
      if (nextTest === -1) {
        throw new Error("Template contract changed: cannot isolate the prefix loader test.");
      }
      output = `${output.slice(0, prefixTestStart)}${output.slice(nextTest)}`;
    }
    return output;
  });
  await transformRequired(root, "README.md", (content) => content.replace(/^\| `PREFIX`.*\n/mu, "").replace(/prefix commands/giu, "message commands"));
}
async function validateOutput(root, options) {
  const extension = options.language;
  const required = [
    `.env.example`,
    `.env`,
    `.gitignore`,
    `bun.lock`,
    `index.${extension}`,
    `scripts/deploy-commands.${extension}`,
    `package.json`,
    `README.md`,
    `.github/workflows/ci.yml`,
    `config/env.test.${extension}`
  ];
  for (const relativePath of required) {
    if (!await pathExists(join(root, relativePath))) {
      throw new Error(`Generated project is missing required path: ${relativePath}.`);
    }
  }
  const pkg = JSON.parse(await readText(join(root, "package.json")));
  for (const script of ["dev", "start", "deploy", "typecheck", "lint", "test"]) {
    if (!pkg.scripts[script])
      throw new Error(`Generated package is missing the ${script} script.`);
  }
  if (options.language === "js") {
    const staleSources = await collectFiles(root, "**/*.ts");
    if (staleSources.length > 0)
      throw new Error(`JavaScript output contains .ts files.`);
    const docs = await readText(join(root, "README.md"));
    if (/\.ts\b|TypeScript/u.test(docs)) {
      throw new Error("JavaScript README contains stale TypeScript references.");
    }
  }
  if (!options.prefix) {
    const prefixPaths = await collectFiles(root, "bot/prefix/**/*");
    if (prefixPaths.length > 0)
      throw new Error("Prefix-disabled output contains prefix command files.");
    const intents = await readText(join(root, `bot/intents.${extension}`));
    if (/GatewayIntentBits\.GuildMembers|PREFIX_COMMANDS_ENABLED\s*=\s*true/u.test(intents)) {
      throw new Error("Prefix-disabled output requests unnecessary Discord intents.");
    }
  }
}
async function defaultRunCommand(command, cwd, quiet) {
  const process2 = Bun.spawn({
    cmd: command,
    cwd,
    stdin: "ignore",
    stdout: quiet ? "pipe" : "inherit",
    stderr: quiet ? "pipe" : "inherit"
  });
  const [exitCode, stdout, stderr] = await Promise.all([
    process2.exited,
    quiet ? new Response(process2.stdout).text() : "",
    quiet ? new Response(process2.stderr).text() : ""
  ]);
  if (exitCode !== 0) {
    const details = [stdout, stderr].filter(Boolean).join(`
`).trim();
    throw new Error(`Command failed (${command.join(" ")})${details ? `: ${details}` : ""}`);
  }
}
async function generateProject(options, dependencies = {}) {
  const outputRoot = resolve(options.outputDir);
  await mkdir(outputRoot, { recursive: true });
  const destination = resolve(outputRoot, options.identity.directoryName);
  if (parse(destination).dir !== outputRoot || !destination.startsWith(`${outputRoot}${sep}`)) {
    throw new UsageError("Resolved project destination escapes the selected output directory.");
  }
  if (await pathExists(destination)) {
    throw new UsageError(`Destination already exists: ${destination}`);
  }
  const templateDir = dependencies.templateDir ?? resolve(import.meta.dir, "../template");
  if (!await pathExists(templateDir))
    throw new Error(`Template directory not found: ${templateDir}`);
  const temporaryDirectory = join(outputRoot, `.${options.identity.directoryName}.volt-${randomUUID()}.tmp`);
  const runCommand = dependencies.runCommand ?? defaultRunCommand;
  const injectedFailure = process.env.VOLT_TEST_FAIL_STAGE;
  const stage = async (name) => {
    await dependencies.onStage?.(name, temporaryDirectory);
    if (injectedFailure === name)
      throw new Error(`Injected failure at ${name}.`);
  };
  try {
    await cp(templateDir, temporaryDirectory, {
      recursive: true,
      errorOnExist: true,
      force: false
    });
    await stage("copied");
    await configureEnvironment(temporaryDirectory, options.prefix, options.prefixValue);
    await stage("environment");
    await configurePackage(temporaryDirectory, options);
    await makeDeployEntrypointImportSafe(temporaryDirectory);
    await stage("package");
    if (!options.prefix)
      await disablePrefixCommands(temporaryDirectory, "ts");
    await stage("features");
    if (options.language === "js")
      await convertToJavaScript(temporaryDirectory);
    await stage("language");
    await validateOutput(temporaryDirectory, options);
    await stage("validated");
    if (options.install)
      await runCommand(["bun", "install"], temporaryDirectory, options.json);
    if (options.install && !await pathExists(join(temporaryDirectory, "bun.lock"))) {
      throw new Error("Dependency installation completed without producing bun.lock.");
    }
    if (options.git)
      await runCommand(["git", "init", "--quiet"], temporaryDirectory, options.json);
    try {
      await rename(temporaryDirectory, destination);
    } catch (error) {
      const code = error.code;
      if (code === "EEXIST" || code === "ENOTEMPTY") {
        throw new UsageError(`Destination already exists: ${destination}`);
      }
      throw error;
    }
    return destination;
  } catch (error) {
    if (await pathExists(temporaryDirectory)) {
      try {
        await rm(temporaryDirectory, { recursive: true, force: false });
      } catch (cleanupError) {
        throw new AggregateError([error, cleanupError], `Generation failed and rollback could not remove ${temporaryDirectory}; remove it manually.`);
      }
    }
    throw error;
  }
}
async function packageVersion() {
  const pkg = JSON.parse(await readText(resolve(import.meta.dir, "../package.json")));
  return pkg.version ?? "unknown";
}
async function run() {
  let json = Bun.argv.slice(2).includes("--json");
  try {
    const cli = parseArgs(Bun.argv.slice(2));
    json = cli.json;
    if (cli.help) {
      console.log(HELP);
      return;
    }
    if (cli.version) {
      console.log(await packageVersion());
      return;
    }
    const options = await resolveOptions(cli);
    if (!options.json)
      console.log(cyan(`Scaffolding ${options.identity.displayName}...`));
    const destination = await generateProject(options);
    if (options.json) {
      console.log(JSON.stringify({
        ok: true,
        destination,
        options: { ...options, identity: options.identity }
      }));
    } else {
      console.log(green("Project created successfully."));
      console.log(`
Next steps:
  cd ${options.identity.directoryName}`);
      if (!options.install)
        console.log("  bun install");
      console.log("  cp .env.example .env");
      console.log("  bun run dev");
    }
  } catch (error) {
    const exitCode = error instanceof UsageError ? error.exitCode : 1;
    const message = formatError(error);
    if (json)
      console.error(JSON.stringify({ ok: false, error: message, exitCode }));
    else
      console.error(red(`Error: ${message}`));
    process.exitCode = exitCode;
  }
}
function formatError(error) {
  if (error instanceof AggregateError) {
    const causes = error.errors.map((cause) => cause instanceof Error ? cause.message : String(cause)).join("; ");
    return causes ? `${error.message} (${causes})` : error.message;
  }
  return error instanceof Error ? error.message : String(error);
}
if (import.meta.main)
  await run();
export {
  validateProjectIdentity,
  validatePackageName,
  parseArgs,
  generateProject,
  UsageError
};
