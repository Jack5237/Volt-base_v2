import { MessageFlags } from "discord.js";
import type { ComponentHandler } from "../../types/bot";

/**
 * Sample button handler. Attach a button with customId "example:ping" to any
 * message and this handler will fire, proving the component dispatch pipeline
 * works end-to-end.
 *
 * Example (inside a command):
 *   const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
 *     new ButtonBuilder()
 *       .setCustomId("example:ping")
 *       .setLabel("Ping")
 *       .setStyle(ButtonStyle.Primary)
 *   );
 *   await interaction.reply({ components: [row] });
 */
const component: ComponentHandler = {
  customId: "example:ping",
  async execute(interaction) {
    await interaction.reply({
      content: "Pong! The example button handler fired.",
      flags: MessageFlags.Ephemeral,
    });
  },
};

export default component;
