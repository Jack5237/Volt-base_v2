import { client } from "../client";
import { loadFiles } from "../../utils/fileLoader";
import { logger } from "../../utils/logger";
import { PrefixCommand } from "../../types/bot";

export async function loadPrefixCommands() {
  const files = await loadFiles("./bot/prefix");

  for (const file of files) {
    try {
      const module = await import(`${file}?t=${Date.now()}`);
      const command: PrefixCommand = module.default;

      if (command && command.name && command.execute) {
        client.prefixCommands.set(command.name, command);
        if (command.aliases) {
          command.aliases.forEach((alias) =>
            client.prefixCommands.set(alias, command)
          );
        }
        logger.debug(`Loaded prefix command: ${command.name}`);
      }
    } catch (error) {
      logger.error(`Error loading prefix command ${file}:`, error);
    }
  }
}
