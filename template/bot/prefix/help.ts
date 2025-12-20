import { PrefixCommand } from "../../types/bot";

const command: PrefixCommand = {
  name: "help",
  description: "List all available commands",
  async execute(message, args, client) {
    const commands = client.prefixCommands
      .map(
        (cmd) =>
          `\`${client.config.prefix}${cmd.name}\`: ${
            cmd.description || "No description"
          }`
      )
      .join("\n");
    await message.reply(`**Available Commands:**\n${commands}`);
  },
};

export default command;
