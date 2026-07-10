import { REST, RESTEvents, Routes } from "discord.js";
import { env } from "../config/env";
import type { SlashCommand } from "../types/bot";
import { logger } from "./logger";
import { incrementMetric } from "./operations";

export interface RegistrarRest {
  put: REST["put"];
  on: REST["on"];
  removeListener: REST["removeListener"];
}

export interface RegisterCommandOptions {
  clientId?: string;
  guildId?: string;
  /** Injectable to keep command deployment tests offline. */
  rest?: RegistrarRest;
}

/**
 * Register application (/) commands with Discord.
 *
 * Deployment target is driven by `GUILD_ID`:
 *   - GUILD_ID set   -> guild commands (update instantly, not globally rate-limited).
 *                       Ideal for development.
 *   - GUILD_ID unset -> global commands (can take up to ~1h to propagate).
 *                       Use for production.
 *
 * This function is intentionally free of any live-client dependency so it can be
 * called from a standalone script (`scripts/deploy-commands.ts`) as well as from
 * an opt-in path inside the `ready` event.
 *
 * @param commands  The slash commands to deploy.
 * @param options   Optional overrides for clientId / guildId (defaults read from env).
 * @returns The number of commands registered.
 */
export async function registerCommands(
  commands: SlashCommand[],
  options: RegisterCommandOptions = {},
): Promise<number> {
  const clientId = options.clientId ?? env.CLIENT_ID;
  const guildId = options.guildId ?? env.GUILD_ID;

  if (!clientId) {
    throw new Error("CLIENT_ID is required to deploy commands. Set it in your .env file.");
  }

  const body = commands.map((cmd) => cmd.data.toJSON());
  const rest = options.rest ?? new REST({ version: "10" }).setToken(env.TOKEN);
  const onRateLimited = () => incrementMetric("discord_rest_rate_limits_total");
  rest.on(RESTEvents.RateLimited, onRateLimited);

  logger.info(`Refreshing ${body.length} application (/) command(s)...`);

  try {
    if (guildId) {
      await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body });
      logger.info("Successfully registered guild commands", { count: body.length });
    } else {
      await rest.put(Routes.applicationCommands(clientId), { body });
      logger.info("Successfully registered global commands", { count: body.length });
    }
  } finally {
    rest.removeListener(RESTEvents.RateLimited, onRateLimited);
  }

  return body.length;
}
