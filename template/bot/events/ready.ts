import { Events } from "discord.js";
import { env } from "../../config/env";
import type { BotEvent } from "../../types/bot";
import { logger } from "../../utils/logger";
import { registerCommands } from "../../utils/registrar";

const event: BotEvent<Events.ClientReady> = {
  name: Events.ClientReady,
  once: true,
  async execute(client) {
    logger.info(`Ready! Logged in as ${client.user?.tag}`);
    logger.info(`Loaded ${client.commands.size} slash commands.`);
    logger.info(`Loaded ${client.prefixCommands.size} prefix commands.`);

    // Command deployment is a DELIBERATE step, not something that runs on every
    // restart — re-registering global commands each boot risks rate limits.
    // Deploy commands explicitly with: `bun run scripts/deploy-commands.ts`.
    //
    // Opt-in convenience for development only: set AUTO_DEPLOY=true AND GUILD_ID.
    // Guild commands update instantly and are not globally rate-limited, so this
    // is safe to run on startup during local dev. It is OFF by default.
    if (env.AUTO_DEPLOY) {
      if (!env.GUILD_ID) {
        logger.warn(
          "AUTO_DEPLOY is set but GUILD_ID is not — skipping. AUTO_DEPLOY only deploys to a dev guild. Use `bun run scripts/deploy-commands.ts` for global deploys.",
        );
        return;
      }
      try {
        await registerCommands([...client.commands.values()], {
          clientId: client.user?.id,
          guildId: env.GUILD_ID,
        });
      } catch (error) {
        logger.error("AUTO_DEPLOY failed to register commands:", error);
      }
    }
  },
};

export default event;
