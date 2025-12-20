import { client } from "../client";
import { loadFiles } from "../../utils/fileLoader";
import { logger } from "../../utils/logger";
import { ComponentHandler } from "../../types/bot";

export async function loadComponents() {
  const files = await loadFiles("./bot/components");

  for (const file of files) {
    try {
      const module = await import(`${file}?t=${Date.now()}`);
      const component: ComponentHandler = module.default;

      if (component && component.customId && component.execute) {
        client.components.set(component.customId, component);
        logger.debug(`Loaded component: ${component.customId}`);
      }
    } catch (error) {
      logger.error(`Error loading component ${file}:`, error);
    }
  }
}
