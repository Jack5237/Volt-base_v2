import { describe, expect, it } from "bun:test";
import type { ChatInputCommandInteraction } from "discord.js";
import type { BotClient, CooldownStore, SlashCommand } from "../../types/bot";
import { checkCooldown, MemoryCooldownStore } from "./cooldown";

function makeClient(store: CooldownStore = new MemoryCooldownStore()): BotClient {
  return { cooldowns: store } as unknown as BotClient;
}

function makeInteraction(userId = "user-1", guildId: string | null = "guild-1") {
  return { user: { id: userId }, guildId } as unknown as ChatInputCommandInteraction;
}

function makeCommand(cooldown?: number): SlashCommand {
  return { data: { name: "test" }, cooldown, execute: async () => {} } as unknown as SlashCommand;
}

describe("MemoryCooldownStore", () => {
  it("uses an injected monotonic clock and expires entries", async () => {
    let now = 1_000;
    const store = new MemoryCooldownStore({ now: () => now });
    const key = { command: "ping", userId: "u" };
    expect(await store.consume(key, 500)).toBe(0);
    expect(await store.consume(key, 500)).toBe(500);
    now += 501;
    expect(await store.consume(key, 500)).toBe(0);
    expect(store.size).toBe(1);
  });

  it("stays bounded under high-cardinality use", async () => {
    const store = new MemoryCooldownStore({ maxEntries: 3, now: () => 100 });
    for (let index = 0; index < 100; index += 1) {
      await store.consume({ command: "ping", userId: `user-${index}` }, 10_000);
    }
    expect(store.size).toBe(3);
  });

  it("separates guild and DM scopes", async () => {
    const store = new MemoryCooldownStore({ now: () => 100 });
    expect(await store.consume({ command: "ping", userId: "u", guildId: "g" }, 100)).toBe(0);
    expect(await store.consume({ command: "ping", userId: "u" }, 100)).toBe(0);
  });

  it("rejects an invalid maximum", () => {
    expect(() => new MemoryCooldownStore({ maxEntries: 0 })).toThrow(/positive integer/);
  });
});

describe("checkCooldown", () => {
  it("allows first use and blocks immediate reuse", async () => {
    const client = makeClient(new MemoryCooldownStore({ now: () => 1_000 }));
    expect((await checkCooldown(client, makeInteraction(), makeCommand(5))).blocked).toBe(false);
    const denied = await checkCooldown(client, makeInteraction(), makeCommand(5));
    expect(denied).toEqual({ blocked: true, remaining: 5 });
  });

  it("does not consume storage when disabled", async () => {
    const store = new MemoryCooldownStore();
    expect((await checkCooldown(makeClient(store), makeInteraction(), makeCommand())).blocked).toBe(
      false,
    );
    expect(store.size).toBe(0);
  });

  it("supports a swappable custom store contract", () => {
    let calls = 0;
    const sharedStore = {
      consume() {
        calls += 1;
        return calls === 1 ? 0 : 1_500;
      },
    };
    const first = checkCooldown(makeClient(sharedStore), makeInteraction(), makeCommand(3));
    const second = checkCooldown(makeClient(sharedStore), makeInteraction(), makeCommand(3));
    expect(first.blocked).toBe(false);
    expect(second).toEqual({ blocked: true, remaining: 2 });
  });
});
