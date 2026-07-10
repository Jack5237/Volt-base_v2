import { describe, expect, test } from "bun:test";
import type { ChatInputCommandInteraction } from "discord.js";
import { PermissionFlagsBits, PermissionsBitField } from "discord.js";
import type { BotClient, SlashCommand } from "../../types/bot";
import { checkPermissions } from "./permissions";

const client = {} as BotClient;
const command = (overrides: Partial<SlashCommand> = {}) =>
  ({ data: { name: "secure" }, execute: async () => {}, ...overrides }) as unknown as SlashCommand;
const interaction = (inGuild: boolean, memberPermissions: unknown = null) =>
  ({ inGuild: () => inGuild, memberPermissions }) as unknown as ChatInputCommandInteraction;

describe("checkPermissions", () => {
  test("blocks guild-only commands in DMs", () => {
    expect(checkPermissions(client, interaction(false), command({ guildOnly: true }))).toEqual({
      blocked: true,
      reason: "This command can only be used inside a server.",
    });
  });

  test("blocks missing and unresolved permissions", () => {
    const secured = command({ permissions: [PermissionFlagsBits.ManageGuild] });
    // No resolvable permissions -> blocked as unresolved.
    expect(checkPermissions(client, interaction(true, null), secured).blocked).toBe(true);
    const perms = new PermissionsBitField(PermissionFlagsBits.ViewChannel);
    expect(checkPermissions(client, interaction(true, perms), secured).reason).toContain(
      "ManageGuild",
    );
  });

  test("lists every missing permission", () => {
    const secured = command({
      permissions: [PermissionFlagsBits.ManageGuild, PermissionFlagsBits.BanMembers],
    });
    const reason = checkPermissions(
      client,
      interaction(true, new PermissionsBitField()),
      secured,
    ).reason;
    expect(reason).toContain("ManageGuild");
    expect(reason).toContain("BanMembers");
  });

  test("allows a member with required permissions", () => {
    const secured = command({ permissions: [PermissionFlagsBits.ManageGuild] });
    const perms = new PermissionsBitField(PermissionFlagsBits.ManageGuild);
    expect(checkPermissions(client, interaction(true, perms), secured)).toEqual({
      blocked: false,
    });
  });

  test("does not require member data for an unrestricted command", () => {
    expect(checkPermissions(client, interaction(false), command())).toEqual({ blocked: false });
  });
});
