import { client } from "../client";
import { loadFiles } from "../../utils/fileLoader";
import { logger } from "../../utils/logger";
import { SlashCommand } from "../../types/bot";

export async function loadCommands() {
  const files = await loadFiles("./bot/commands");

  for (const file of files) {
    try {
      // Cache busting for hot reload
      const module = await import(`${file}?t=${Date.now()}`);
      const command: SlashCommand = module.default;

      if (command && command.data && command.execute) {
        client.commands.set(command.data.name, command);
        logger.debug(`Loaded slash command: ${command.data.name}`);
      } else {
        logger.warn(
          `Skipped loading command at ${file} - missing default export or required properties.`
        );
      }
    } catch (error) {
      logger.error(`Error loading command ${file}:`, error);
    }
  }
}
