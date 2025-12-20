import { client } from "../client";
import { loadFiles } from "../../utils/fileLoader";
import { logger } from "../../utils/logger";
import { BotEvent } from "../../types/bot";

export async function loadEvents() {
  const files = await loadFiles("./bot/events");

  for (const file of files) {
    try {
      const module = await import(`${file}?t=${Date.now()}`);
      const event: BotEvent<any> = module.default;

      if (event && event.name && event.execute) {
        if (event.once) {
          client.once(event.name, (...args) => event.execute(client, ...args));
        } else {
          client.on(event.name, (...args) => event.execute(client, ...args));
        }
        logger.debug(`Loaded event: ${event.name}`);
      }
    } catch (error) {
      logger.error(`Error loading event ${file}:`, error);
    }
  }
}
