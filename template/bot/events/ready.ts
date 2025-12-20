import { Events } from "discord.js";
import { BotEvent } from "../../types/bot";
import { logger } from "../../utils/logger";

const event: BotEvent<Events.ClientReady> = {
  name: Events.ClientReady,
  once: true,
  async execute(client) {
    logger.info(`Ready! Logged in as ${client.user?.tag}`);
    logger.info(`Loaded ${client.commands.size} slash commands.`);
    logger.info(`Loaded ${client.prefixCommands.size} prefix commands.`);

    // Suggestion: Register commands here or in a separate script.
    // For development, we often rely on global or guild registration.
    // This starter keeps it simple.
  },
};

export default event;
