import { Events } from "discord.js";
import { BotEvent, PrefixCommand } from "../../types/bot";
import { logger } from "../../utils/logger";

const event: BotEvent<Events.MessageCreate> = {
  name: Events.MessageCreate,
  async execute(client, message) {
    if (message.author.bot) return;

    const prefix = client.config.prefix;
    if (!message.content.startsWith(prefix)) return;

    const args = message.content.slice(prefix.length).trim().split(/ +/);
    const commandName = args.shift()?.toLowerCase();

    if (!commandName) return;

    const command = client.prefixCommands.get(commandName);

    if (!command) return;

    try {
      await command.execute(message, args, client);
    } catch (error) {
      logger.error(`Error executing prefix command ${commandName}`, error);
      message.reply("There was an error executing that command.");
    }
  },
};

export default event;
