/**
 * Standalone command-deployment script.
 *
 * Run deliberately whenever your slash commands change:
 *
 *   bun run scripts/deploy-commands.ts
 *
 * Deployment target is driven by `GUILD_ID`:
 *   - GUILD_ID set   -> registers to that guild (instant, ideal for dev).
 *   - GUILD_ID unset -> registers globally (can take up to ~1h to propagate).
 *
 * This does NOT log the bot in — it loads commands from disk and pushes them to
 * Discord's REST API via the registrar, then exits.
 */
import { client } from "../bot/client";
import { loadCommands } from "../bot/loaders/command.loader";
import { env } from "../config/env";
import { logger } from "../utils/logger";
import { registerCommands } from "../utils/registrar";

async function main(): Promise<void> {
  logger.info("Deploying application (/) commands...");

  // Populate client.commands from ./bot/commands (no login required).
  await loadCommands();

  const commands = [...client.commands.values()];
  if (commands.length === 0) {
    logger.warn("No commands found in ./bot/commands — nothing to deploy.");
    return;
  }

  const target = env.GUILD_ID ? `guild ${env.GUILD_ID}` : "globally";
  logger.info(`Target: ${target} (${commands.length} command(s)).`);

  await registerCommands(commands);

  logger.info("Command deployment complete.");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    logger.error("Command deployment failed:", error);
    process.exit(1);
  });
