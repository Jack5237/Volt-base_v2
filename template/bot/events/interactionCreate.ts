import { Events, type Interaction, MessageFlags } from "discord.js";
import type { BotClient, BotEvent, ComponentHandler } from "../../types/bot";
import { acknowledgeAutocompleteFailure, respondWithError } from "../../utils/errorBoundary";
import { logger } from "../../utils/logger";
import { incrementMetric } from "../../utils/operations";
import { checkCooldown } from "../middleware/cooldown";
import { checkPermissions } from "../middleware/permissions";

// Compiled regex patterns are cached per handler so they are not recompiled on
// every interaction (they are validated once at load time in component.loader).
const patternCache = new WeakMap<ComponentHandler, RegExp | null>();

function componentPattern(handler: ComponentHandler): RegExp | null {
  const cached = patternCache.get(handler);
  if (cached !== undefined) return cached;
  let compiled: RegExp | null = null;
  try {
    compiled = new RegExp(handler.customId);
  } catch {
    logger.warn(`Invalid regex customId for component handler: ${handler.customId}`);
  }
  patternCache.set(handler, compiled);
  return compiled;
}

/**
 * Resolve a component handler. An exact `customId` match always wins; otherwise
 * regex handlers are tried in load order. Components load from a sorted file list,
 * so regex resolution is deterministic across runs.
 */
export function resolveComponent(
  client: BotClient,
  customId: string,
): ComponentHandler | undefined {
  const exact = client.components.get(customId);
  if (exact) return exact;

  for (const handler of client.components.values()) {
    if (handler.regex && componentPattern(handler)?.test(customId)) return handler;
  }

  return undefined;
}

const event: BotEvent<Events.InteractionCreate> = {
  name: Events.InteractionCreate,
  async execute(client: BotClient, interaction: Interaction) {
    if (!client.runtime.acceptingWork) {
      if (interaction.isRepliable()) {
        await respondWithError(interaction, "The bot is restarting; please try again shortly.", {
          event: Events.InteractionCreate,
        });
      }
      return;
    }

    // Autocomplete
    if (interaction.isAutocomplete()) {
      const command = client.commands.get(interaction.commandName);
      if (!command?.autocomplete) return;
      try {
        await command.autocomplete(interaction, client);
      } catch (error) {
        logger
          .child({ command: interaction.commandName, interactionId: interaction.id })
          .error("Autocomplete failed", error);
        await acknowledgeAutocompleteFailure(interaction, { command: interaction.commandName });
      }
      return;
    }

    // Chat input (slash) commands
    if (interaction.isChatInputCommand()) {
      const command = client.commands.get(interaction.commandName);

      if (!command) {
        logger.warn(`No command matching ${interaction.commandName} was found.`);
        return;
      }

      // Middleware: permissions + guildOnly
      const permission = checkPermissions(client, interaction, command);
      if (permission.blocked) {
        await interaction.reply({
          content: permission.reason ?? "You cannot use this command here.",
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      // Middleware: cooldown
      const cooldown = checkCooldown(client, interaction, command);
      if (cooldown.blocked) {
        incrementMetric("cooldown_denials_total");
        await interaction.reply({
          content: `Please wait ${cooldown.remaining ?? 0}s before using \`/${interaction.commandName}\` again.`,
          flags: MessageFlags.Ephemeral,
        });
        return;
      }

      try {
        incrementMetric("commands_total");
        await command.execute(interaction, client);
      } catch (error) {
        incrementMetric("command_failures_total");
        logger
          .child({ command: interaction.commandName, interactionId: interaction.id })
          .error("Slash command execution failed", error);
        await respondWithError(interaction, "There was an error executing this command.", {
          command: interaction.commandName,
        });
      }
      return;
    }

    // Components: buttons, select menus, modals
    if (interaction.isButton() || interaction.isAnySelectMenu() || interaction.isModalSubmit()) {
      const handler = resolveComponent(client, interaction.customId);

      if (!handler) {
        logger.warn(`No component handler matching ${interaction.customId} was found.`);
        return;
      }

      try {
        incrementMetric("components_total");
        await handler.execute(interaction, client);
      } catch (error) {
        incrementMetric("component_failures_total");
        logger
          .child({ component: interaction.customId, interactionId: interaction.id })
          .error("Component execution failed", error);
        await respondWithError(interaction, "There was an error handling this interaction.", {
          component: interaction.customId,
        });
      }
    }
  },
};

export default event;
