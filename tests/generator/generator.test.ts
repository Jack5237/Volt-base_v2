import { afterAll, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  type GeneratorOptions,
  generateProject,
  parseArgs,
  UsageError,
  validatePackageName,
  validateProjectIdentity,
} from "../../bin/create";

const roots: string[] = [];

async function temporaryRoot(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "volt-generator-test-"));
  roots.push(root);
  return root;
}

afterAll(async () => {
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })));
});

async function run(command: string[], cwd: string, env?: Record<string, string>): Promise<string> {
  const child = Bun.spawn({
    cmd: command,
    cwd,
    env: { ...process.env, ...env },
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  });
  const [exitCode, stdout, stderr] = await Promise.all([
    child.exited,
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ]);
  if (exitCode !== 0) {
    throw new Error(`${command.join(" ")} exited ${exitCode}\n${stdout}\n${stderr}`);
  }
  return `${stdout}${stderr}`;
}

function options(
  outputDir: string,
  name: string,
  language: "ts" | "js" = "ts",
  prefix = true,
): GeneratorOptions {
  return {
    identity: validateProjectIdentity(name),
    language,
    prefix,
    prefixValue: "!",
    outputDir,
    install: false,
    git: false,
    json: true,
  };
}

describe("validated CLI model", () => {
  test("accepts npm-safe project and scoped package identities", () => {
    expect(validateProjectIdentity("my-bot")).toEqual({
      displayName: "my-bot",
      directoryName: "my-bot",
      packageName: "my-bot",
    });
    expect(validatePackageName("@volt/my-bot")).toBe("@volt/my-bot");
  });

  test("rejects traversal, filesystem paths, controls, whitespace, reserved, and invalid npm names", () => {
    const invalid = [
      "",
      ".",
      "..",
      "../escape",
      "nested/project",
      "nested\\project",
      "/absolute",
      " trailing",
      "trailing ",
      "UPPERCASE",
      "node_modules",
      "con",
      "bad name",
      "bad\nname",
      "a..b",
    ];
    for (const name of invalid) expect(() => validateProjectIdentity(name)).toThrow(UsageError);
  });

  test("parses deterministic non-interactive flags and rejects unknown values", () => {
    expect(
      parseArgs([
        "bot",
        "--language=js",
        "--no-prefix",
        "--output-dir",
        "/tmp/projects",
        "--yes",
        "--install",
        "--git",
        "--json",
      ]),
    ).toMatchObject({
      projectName: "bot",
      language: "js",
      prefix: false,
      outputDir: "/tmp/projects",
      yes: true,
      install: true,
      git: true,
      json: true,
    });
    expect(() => parseArgs(["bot", "--language", "rust"])).toThrow(UsageError);
    expect(() => parseArgs(["bot", "--unknown"])).toThrow(UsageError);
  });
});

describe("transactional generation", () => {
  test("rolls back every injectable pre-publication stage", async () => {
    const root = await temporaryRoot();
    const stages = [
      "copied",
      "environment",
      "package",
      "features",
      "language",
      "validated",
    ] as const;
    for (const stage of stages) {
      const name = `failure-${stage}`;
      await expect(
        generateProject(options(root, name, "js", false), {
          onStage(current) {
            if (current === stage) throw new Error(`fault: ${stage}`);
          },
        }),
      ).rejects.toThrow(`fault: ${stage}`);
      expect(await readdir(root)).not.toContain(name);
      expect((await readdir(root)).some((entry) => entry.includes(name))).toBe(false);
    }
  });

  test("a real conversion error is fatal and leaves no partial project", async () => {
    const root = await temporaryRoot();
    await expect(
      generateProject(options(root, "broken-conversion", "js"), {
        async onStage(stage, temporaryDirectory) {
          if (stage === "package") {
            await writeFile(join(temporaryDirectory, "broken.ts"), "const value: = ;\n");
          }
        },
      }),
    ).rejects.toThrow();
    expect(await readdir(root)).toEqual([]);
  });

  test("never replaces an existing destination", async () => {
    const root = await temporaryRoot();
    const existing = join(root, "existing");
    await mkdir(existing);
    await Bun.write(join(existing, "owned.txt"), "user data");
    await expect(generateProject(options(root, "existing"))).rejects.toThrow(UsageError);
    expect(await readFile(join(existing, "owned.txt"), "utf8")).toBe("user data");
  });

  test("install command failures roll back instead of publishing", async () => {
    const root = await temporaryRoot();
    const configured = options(root, "failed-install");
    configured.install = true;
    await expect(
      generateProject(configured, {
        runCommand: async () => {
          throw new Error("offline install failure");
        },
      }),
    ).rejects.toThrow("offline install failure");
    expect(await readdir(root)).toEqual([]);
  });

  test("CLI failures return nonzero and clean temporary output", async () => {
    const root = await temporaryRoot();
    const child = Bun.spawn({
      cmd: [
        process.execPath,
        join(import.meta.dir, "../../bin/create.ts"),
        "failed-cli",
        "--yes",
        "--no-install",
        "--no-git",
        "--output-dir",
        root,
      ],
      env: { ...process.env, VOLT_TEST_FAIL_STAGE: "copied" },
      stdout: "pipe",
      stderr: "pipe",
    });
    expect(await child.exited).toBe(1);
    expect(await readdir(root)).toEqual([]);
  });
});

for (const language of ["ts", "js"] as const) {
  for (const prefix of [true, false]) {
    const label = `${language} / prefix ${prefix ? "on" : "off"}`;
    test(`generated contract: ${label}`, async () => {
      const root = await temporaryRoot();
      const name = `matrix-${language}-${prefix ? "prefix" : "slash"}`;
      const project = await generateProject(options(root, name, language, prefix));
      const extension = language;
      const pkg = JSON.parse(await readFile(join(project, "package.json"), "utf8"));

      expect(pkg.name).toBe(name);
      expect(pkg.scripts.test).toBe("bun test");
      expect(pkg.scripts.deploy).toContain(`deploy-commands.${extension}`);
      expect(await Bun.file(join(project, ".env.example")).exists()).toBe(true);
      expect(await readFile(join(project, ".env"), "utf8")).toBe("");
      expect(await Bun.file(join(project, ".gitignore")).text()).toContain(".env");
      expect(await Bun.file(join(project, ".github/workflows/ci.yml")).exists()).toBe(true);
      expect((await readdir(join(project, "config"))).some((file) => file.includes(".test."))).toBe(
        true,
      );

      const readme = await readFile(join(project, "README.md"), "utf8");
      if (language === "js") {
        expect(await Bun.file(join(project, "index.js")).exists()).toBe(true);
        expect(await Bun.file(join(project, "index.ts")).exists()).toBe(false);
        expect(readme).not.toMatch(/\.ts\b|TypeScript/);
        expect(readme).toContain("JavaScript");
      }

      const intentsSource = await readFile(join(project, `bot/intents.${extension}`), "utf8");
      if (!prefix) {
        expect(await Bun.file(join(project, "bot/prefix")).exists()).toBe(false);
        expect(
          await Bun.file(join(project, `bot/events/messageCreate.${extension}`)).exists(),
        ).toBe(false);
        expect(intentsSource).toMatch(
          /PREFIX_COMMANDS_ENABLED\s*=\s*false|GatewayIntentBits\.Guilds/,
        );
        expect(await Bun.file(join(project, ".env.example")).text()).not.toContain("PREFIX=");
        expect(readme).not.toContain("`PREFIX`");
      }

      await run([process.execPath, "install"], project);
      expect(await Bun.file(join(project, "bun.lock")).exists()).toBe(true);
      await run([process.execPath, "install", "--frozen-lockfile"], project);
      await run([process.execPath, "run", "typecheck"], project);
      await run([process.execPath, "run", "lint"], project);
      await run([process.execPath, "run", "test"], project);

      const smoke = [
        `const { loadCommands } = await import(\`\${process.cwd()}/bot/loaders/command.loader.${extension}\`);`,
        "await import(`${process.cwd()}/bot/loaders/component.loader." + extension + "`);",
        "await import(`${process.cwd()}/bot/loaders/event.loader." + extension + "`);",
        prefix
          ? "await import(`${process.cwd()}/bot/loaders/prefix.loader." + extension + "`);"
          : "",
        "await import(`${process.cwd()}/scripts/deploy-commands." + extension + "`);",
        // Boot the bot far enough to construct the client and populate a registry.
        `const { client } = await import(\`\${process.cwd()}/bot/client.${extension}\`);`,
        `if (typeof client.cooldowns.consume !== "function") throw new Error("cooldown store missing");`,
        "await loadCommands();",
        `if (client.commands.size < 1) throw new Error("expected at least one loaded command");`,
        `const { intents } = await import(\`\${process.cwd()}/bot/intents.${extension}\`);`,
        `if (intents.length !== ${prefix ? 3 : 1}) throw new Error(\`unexpected intents: \${intents}\`);`,
      ]
        .filter(Boolean)
        .join("\n");
      await run([process.execPath, "-e", smoke], project, {
        DISCORD_TOKEN: "offline-test-token",
        CLIENT_ID: "12345678901234567",
        NODE_ENV: "test",
      });
    }, 120_000);
  }
}
