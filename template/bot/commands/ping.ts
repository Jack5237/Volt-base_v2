import { SlashCommandBuilder } from "discord.js";
import { SlashCommand } from "../../types/bot";

const command: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName("ping")
    .setDescription("Replies with Pong!"),
  async execute(interaction, client) {
    await interaction.reply({ content: `Pong! Latency: ${client.ws.ping}ms` });
  },
};

export default command;
