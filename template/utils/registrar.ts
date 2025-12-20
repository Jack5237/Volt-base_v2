import { REST, Routes } from "discord.js";
import { client } from "../bot/client";
import { logger } from "./logger";

export async function registerCommands() {
  if (!client.user) return;

  const commands = client.commands.map((cmd) => cmd.data.toJSON());
  const rest = new REST({ version: "10" }).setToken(client.config.token || "");

  try {
    logger.info(`Refreshing ${commands.length} application (/) commands...`);

    // In a production bot, you might want to split this into Guild (dev) vs Global (prod)
    // For this template, we'll just do Global for simplicity, or we could check for a GUILD_ID env.

    // Check if GUILD_ID is present in process.env (you'll need to ensure env is loaded)
    const guildId = process.env.GUILD_ID;

    if (guildId) {
      await rest.put(Routes.applicationGuildCommands(client.user.id, guildId), {
        body: commands,
      });
      logger.info(`Successfully registered commands to guild ${guildId}.`);
    } else {
      await rest.put(Routes.applicationCommands(client.user.id), {
        body: commands,
      });
      logger.info("Successfully registered commands globally.");
    }
  } catch (error) {
    logger.error("Failed to register commands:", error);
  }
}
