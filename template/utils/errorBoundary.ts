import {
  type AutocompleteInteraction,
  DiscordAPIError,
  MessageFlags,
  type RepliableInteraction,
} from "discord.js";
import { type LogContext, logger } from "./logger";

// 10062 Unknown interaction (token expired / already gone); 40060 already acknowledged.
const IGNORABLE_INTERACTION_CODES = new Set([10062, 40060]);

function isExpiredInteraction(error: unknown): boolean {
  return error instanceof DiscordAPIError && IGNORABLE_INTERACTION_CODES.has(Number(error.code));
}

export async function respondWithError(
  interaction: RepliableInteraction,
  content: string,
  context: LogContext,
): Promise<boolean> {
  const scoped = logger.child({ ...context, interactionId: interaction.id });
  // Always deliver errors ephemerally. Use followUp when the interaction is already
  // replied or deferred so we never overwrite a public reply with an error message.
  const payload = { content, flags: MessageFlags.Ephemeral } as const;
  try {
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(payload);
    } else {
      await interaction.reply(payload);
    }
    return true;
  } catch (error) {
    if (isExpiredInteraction(error)) {
      scoped.debug("Interaction expired before an error response could be sent");
      return false;
    }
    scoped.error("Failed to send safe interaction error response", error);
    return false;
  }
}

export async function acknowledgeAutocompleteFailure(
  interaction: AutocompleteInteraction,
  context: LogContext,
): Promise<void> {
  try {
    await interaction.respond([]);
  } catch (error) {
    logger
      .child({ ...context, interactionId: interaction.id })
      .error("Failed to acknowledge autocomplete error", error);
  }
}

export function handleEventError(event: string, error: unknown): void {
  logger.child({ event }).error("Unhandled event callback failure", error);
}
