import { Events } from "discord.js";
import { BotEvent } from "../../types/bot";
import { logger } from "../../utils/logger";
import { registerCommands } from "../../utils/registrar";

const event: BotEvent<Events.ClientReady> = {
  name: Events.ClientReady,
  once: true,
  async execute(client) {
    logger.info(`Ready! Logged in as ${client.user?.tag}`);
    logger.info(`Loaded ${client.commands.size} slash commands.`);
    logger.info(`Loaded ${client.prefixCommands.size} prefix commands.`);

    // Register commands
    // In production, you might not want to do this on every restart (due to rate limits),
    // but for a starter template, it ensures things "just work".
    await registerCommands();
  },
};

export default event;
