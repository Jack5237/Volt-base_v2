import { describe, expect, test } from "bun:test";
import { Collection } from "discord.js";
import type { BotClient, ComponentHandler, PrefixCommand, SlashCommand } from "../../types/bot";

process.env.DISCORD_TOKEN ??= "test-token";
process.env.CLIENT_ID ??= "12345678901234567";
process.env.LOG_LEVEL = "error";

function target(): BotClient {
  return {
    commands: new Collection(),
    prefixCommands: new Collection(),
    components: new Collection(),
  } as unknown as BotClient;
}

function slash(name: string): SlashCommand {
  return { data: { name }, execute: async () => {} } as unknown as SlashCommand;
}

function prefix(name: string, aliases?: string[]): PrefixCommand {
  return { name, aliases, execute: async () => {} };
}

function component(customId: string, regex = false): ComponentHandler {
  return { customId, regex, execute: async () => {} } as ComponentHandler;
}

describe("loadFiles", () => {
  test("returns sorted source files and ignores tests", async () => {
    const { loadFiles } = await import("../../utils/fileLoader");
    const files = await loadFiles("./bot/commands");
    expect(files.length).toBeGreaterThan(0);
    expect(files).toEqual([...files].sort((a, b) => a.localeCompare(b)));
    expect(files.some((file) => file.includes(".test."))).toBe(false);
  });

  test("only treats a missing directory as optional", async () => {
    const { loadFiles } = await import("../../utils/fileLoader");
    expect(await loadFiles("./bot/does-not-exist")).toEqual([]);
    expect(loadFiles("./package.json")).rejects.toThrow(/not a directory/);
  });
});

describe("transactional registry loaders", () => {
  test("returns a structured command report", async () => {
    const { loadCommands } = await import("./command.loader");
    const bot = target();
    const result = await loadCommands({
      target: bot,
      files: ["one"],
      importer: async () => ({ default: slash("ping") }),
    });
    expect(result).toMatchObject({ kind: "commands", discovered: 1, loaded: 1, failures: [] });
    expect(result.durationMs).toBeGreaterThanOrEqual(0);
    expect(bot.commands.get("ping")).toBeDefined();
  });

  test("rejects malformed and duplicate commands without partial mutation", async () => {
    const { loadCommands } = await import("./command.loader");
    const bot = target();
    bot.commands.set("existing", slash("existing"));
    const importer = async (file: string) => ({
      default: file === "bad" ? { data: { name: "broken" } } : slash("same"),
    });
    await expect(
      loadCommands({ target: bot, files: ["first", "duplicate", "bad"], importer }),
    ).rejects.toMatchObject({ report: { failures: expect.any(Array) } });
    expect([...bot.commands.keys()]).toEqual(["existing"]);
  });

  test("rejects duplicate prefix aliases transactionally", async () => {
    const { loadPrefixCommands } = await import("./prefix.loader");
    const bot = target();
    bot.prefixCommands.set("old", prefix("old"));
    await expect(
      loadPrefixCommands({
        target: bot,
        files: ["one", "two"],
        importer: async (file) => ({
          default: file === "one" ? prefix("one", ["shared"]) : prefix("two", ["shared"]),
        }),
      }),
    ).rejects.toThrow(/unchanged/);
    expect([...bot.prefixCommands.keys()]).toEqual(["old"]);
  });

  test("component reload removes deleted handlers and rejects invalid regex", async () => {
    const { loadComponents } = await import("./component.loader");
    const bot = target();
    await loadComponents({
      target: bot,
      files: ["old"],
      importer: async () => ({ default: component("old") }),
    });
    await loadComponents({
      target: bot,
      files: ["new"],
      importer: async () => ({ default: component("new") }),
    });
    expect([...bot.components.keys()]).toEqual(["new"]);
    await expect(
      loadComponents({
        target: bot,
        files: ["bad"],
        importer: async () => ({ default: component("[", true) }),
      }),
    ).rejects.toThrow(/unchanged/);
    expect([...bot.components.keys()]).toEqual(["new"]);
  });
});

describe("event listener ownership", () => {
  test("reload preserves listeners not installed by the loader", async () => {
    const { client } = await import("../client");
    const { loadEvents, removeOwnedEventListeners } = await import("./event.loader");
    const external = () => {};
    client.on("debug", external);
    await loadEvents();
    await loadEvents();
    expect(client.listeners("debug")).toContain(external);
    removeOwnedEventListeners(client);
    expect(client.listeners("debug")).toContain(external);
    client.removeListener("debug", external);
  });

  test("duplicate event identities fail before listener mutation", async () => {
    const { client } = await import("../client");
    const { loadEvents } = await import("./event.loader");
    const before = client.listenerCount("warn");
    await expect(
      loadEvents({
        files: ["a", "b"],
        importer: async () => ({ default: { name: "warn", execute: async () => {} } }),
      }),
    ).rejects.toThrow(/unchanged/);
    expect(client.listenerCount("warn")).toBe(before);
  });
});
