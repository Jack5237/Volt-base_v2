import { ActionRowBuilder, ButtonBuilder, ButtonStyle, SlashCommandBuilder } from "discord.js";
import type { SlashCommand } from "../../types/bot";

const command: SlashCommand = {
  data: new SlashCommandBuilder().setName("ping").setDescription("Replies with Pong!"),
  // Demonstrates the middleware layer: one use every 3s per user.
  cooldown: 3,
  async execute(interaction, client) {
    // The button's customId is dispatched by the component handler in
    // bot/components/exampleButton.ts — proving the full interaction pipeline.
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId("example:ping")
        .setLabel("Ping again")
        .setStyle(ButtonStyle.Primary),
    );

    await interaction.reply({
      content: `Pong! Latency: ${client.ws.ping}ms`,
      components: [row],
    });
  },
};

export default command;
