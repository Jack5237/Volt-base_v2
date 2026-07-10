import { Events } from "discord.js";
import type { BotEvent } from "../../types/bot";
import { logger } from "../../utils/logger";

const event: BotEvent<Events.MessageCreate> = {
  name: Events.MessageCreate,
  async execute(client, message) {
    if (!client.runtime.acceptingWork || message.author.bot) return;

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
      logger
        .child({ command: commandName, guild: message.guildId ?? undefined })
        .error("Prefix command execution failed", error);
      try {
        await message.reply("There was an error executing that command.");
      } catch (replyError) {
        logger
          .child({ command: commandName, guild: message.guildId ?? undefined })
          .error("Failed to send prefix command error response", replyError);
      }
    }
  },
};

export default event;
