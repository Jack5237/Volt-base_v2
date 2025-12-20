import { client } from "./bot/client";
import { loadCommands } from "./bot/loaders/command.loader";
import { loadEvents } from "./bot/loaders/event.loader";
import { loadPrefixCommands } from "./bot/loaders/prefix.loader";
import { loadComponents } from "./bot/loaders/component.loader";
import { logger } from "./utils/logger";
import { startHotReload } from "./utils/hotReload";

async function main() {
  logger.info("Starting Volt-Base Bot...");

  // Load modules
  await loadCommands();
  await loadEvents();
  await loadPrefixCommands();
  await loadComponents();

  // Login
  try {
    if (!client.config.token) {
      throw new Error("No token provided in .env");
    }
    await client.login(client.config.token);
    logger.info(`Logged in as ${client.user?.tag}`);

    // Start Hot Reload Watcher
    startHotReload();
  } catch (error) {
    logger.error("Failed to login", error);
    process.exit(1);
  }
}

main();
