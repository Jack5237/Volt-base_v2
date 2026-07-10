import { afterEach, describe, expect, mock, test } from "bun:test";
import { EventEmitter } from "node:events";
import { Routes } from "discord.js";
import type { SlashCommand } from "../types/bot";
import { type RegistrarRest, registerCommands } from "./registrar";

process.env.DISCORD_TOKEN ??= "registrar-fixture-secret";
process.env.LOG_FORMAT = "json";
const originalLog = console.log;
afterEach(() => {
  console.log = originalLog;
});

function command(name: string): SlashCommand {
  return {
    data: { name, toJSON: () => ({ name, description: `${name} command`, type: 1 }) },
    execute: async () => {},
  } as unknown as SlashCommand;
}

function rest(implementation: () => Promise<unknown> = async () => ({})) {
  const emitter = new EventEmitter();
  const put = mock(implementation);
  return Object.assign(emitter, { put }) as unknown as RegistrarRest &
    EventEmitter & { put: typeof put };
}

describe("registerCommands", () => {
  test("uses the global route and supports an empty body", async () => {
    const transport = rest();
    expect(await registerCommands([], { clientId: "12345678901234567", rest: transport })).toBe(0);
    expect(transport.put).toHaveBeenCalledWith(Routes.applicationCommands("12345678901234567"), {
      body: [],
    });
  });

  test("uses the guild route and serializes every command", async () => {
    const transport = rest();
    expect(
      await registerCommands([command("ping"), command("help")], {
        clientId: "12345678901234567",
        guildId: "123456789012345678",
        rest: transport,
      }),
    ).toBe(2);
    expect(transport.put).toHaveBeenCalledWith(
      Routes.applicationGuildCommands("12345678901234567", "123456789012345678"),
      {
        body: [
          { name: "ping", description: "ping command", type: 1 },
          { name: "help", description: "help command", type: 1 },
        ],
      },
    );
  });

  test("rejects a missing client ID before making a request", async () => {
    const transport = rest();
    await expect(registerCommands([], { clientId: "", rest: transport })).rejects.toThrow(
      /CLIENT_ID/,
    );
    expect(transport.put).not.toHaveBeenCalled();
  });

  test("propagates REST failures, removes telemetry listeners, and never logs the token", async () => {
    const secret = process.env.DISCORD_TOKEN ?? "registrar-fixture-secret";
    const transport = rest(async () => {
      throw new Error("Discord unavailable");
    });
    const lines: string[] = [];
    console.log = (...args) => lines.push(args.join(" "));
    await expect(
      registerCommands([command("ping")], {
        clientId: "12345678901234567",
        rest: transport,
      }),
    ).rejects.toThrow("Discord unavailable");
    expect(transport.listenerCount("rateLimited")).toBe(0);
    expect(lines.join("\n")).not.toContain(secret);
  });
});
