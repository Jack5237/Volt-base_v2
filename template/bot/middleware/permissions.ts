import type { ChatInputCommandInteraction } from "discord.js";
import type { BotClient, SlashCommand } from "../../types/bot";

export interface PermissionResult {
  /** True when the interaction should be blocked from executing. */
  blocked: boolean;
  /** Human-readable explanation shown to the user when blocked. */
  reason?: string;
}

/**
 * Checks `command.guildOnly` (blocks DMs) and `command.permissions`
 * (required member permissions) before a command executes.
 */
export function checkPermissions(
  _client: BotClient,
  interaction: ChatInputCommandInteraction,
  command: SlashCommand,
): PermissionResult {
  const requiresGuild =
    command.guildOnly === true ||
    (command.permissions !== undefined && command.permissions.length > 0);

  if (requiresGuild && !interaction.inGuild()) {
    return {
      blocked: true,
      reason: "This command can only be used inside a server.",
    };
  }

  if (command.permissions && command.permissions.length > 0) {
    // `memberPermissions` is resolved by discord.js from the interaction payload and
    // is reliable without the GuildMembers intent, unlike casting `interaction.member`.
    const permissions = interaction.memberPermissions;

    if (!permissions) {
      return {
        blocked: true,
        reason: "Unable to resolve your permissions for this command.",
      };
    }

    const missing = permissions.missing(command.permissions);
    if (missing.length > 0) {
      return {
        blocked: true,
        reason: `You are missing the required permissions: ${missing.join(", ")}.`,
      };
    }
  }

  return { blocked: false };
}
