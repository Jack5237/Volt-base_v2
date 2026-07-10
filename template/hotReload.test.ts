import { expect, test } from "bun:test";

async function waitForValue(path: string, expected: string, timeoutMs = 5_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      if ((await Bun.file(path).text()) === expected) return;
    } catch {
      // The child has not published its atomic observation yet.
    }
    await Bun.sleep(25);
  }
  throw new Error(`Timed out waiting for hot-reload observation: ${expected}`);
}

function commandSource(name: string): string {
  return `export default { data: { name: ${JSON.stringify(name)} }, async execute() {} };\n`;
}

test("bun --hot re-evaluates transactional command discovery for change/add/delete", async () => {
  const root = (await Bun.$`mktemp -d`.text()).trim();
  const commands = `${root}/commands`;
  const observed = `${root}/observed.txt`;
  const entry = `${root}/entry.js`;
  const first = `${commands}/first.js`;
  const second = `${commands}/second.js`;
  const extension = import.meta.path.endsWith(".js") ? "js" : "ts";
  const loader = `${import.meta.dir}/bot/loaders/command.loader.${extension}`;
  const runtime = `${import.meta.dir}/index.${extension}`;
  // Bun.write creates the parent directory tree, so no explicit mkdir is needed.
  await Bun.write(first, commandSource("alpha"));
  await Bun.write(
    entry,
    [
      `process.env.DISCORD_TOKEN = "hot-reload-test";`,
      `process.env.HEALTH_PORT = "0";`,
      `process.env.LOG_LEVEL = "error";`,
      `const { loadCommands } = await import(${JSON.stringify(loader)});`,
      `const { installProcessLifecycle } = await import(${JSON.stringify(runtime)});`,
      `installProcessLifecycle();`,
      `installProcessLifecycle();`,
      `const hookCount = process.listenerCount("uncaughtException");`,
      `globalThis.__voltInitialHookCount ??= hookCount;`,
      `const target = { commands: new Map() };`,
      `await loadCommands({ target, directory: ${JSON.stringify(commands)} });`,
      `const stableHooks = hookCount === globalThis.__voltInitialHookCount;`,
      `await Bun.write(${JSON.stringify(observed)}, [...target.commands.keys()].sort().join(",") + "|" + stableHooks);`,
      `setInterval(() => {}, 1000);`,
    ].join("\n"),
  );

  const child = Bun.spawn([process.execPath, "--hot", entry], {
    cwd: root,
    env: { ...process.env, DISCORD_TOKEN: "hot-reload-test", LOG_LEVEL: "error" },
    stdout: "pipe",
    stderr: "pipe",
  });
  try {
    await waitForValue(observed, "alpha|true");
    await Bun.write(first, commandSource("beta"));
    await waitForValue(observed, "beta|true");
    await Bun.write(second, commandSource("gamma"));
    await Bun.$`rm -f ${first}`.quiet();
    await waitForValue(observed, "gamma|true");
    expect(child.exitCode).toBeNull();
  } finally {
    child.kill(9);
    await child.exited;
    await Bun.$`rm -rf ${root}`.quiet();
  }
}, 20_000);
