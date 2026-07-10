import { describe, expect, test } from "bun:test";
import { GatewayIntentBits } from "discord.js";
import { createIntents } from "./intents";

describe("createIntents", () => {
  test("slash-only mode requests Guilds only", () => {
    expect(createIntents()).toEqual([GatewayIntentBits.Guilds]);
  });

  test("prefix mode adds only required message intents", () => {
    expect(createIntents({ prefixCommands: true })).toEqual([
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
    ]);
    expect(createIntents({ prefixCommands: true })).not.toContain(GatewayIntentBits.GuildMembers);
  });
});
