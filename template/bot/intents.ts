import { GatewayIntentBits } from "discord.js";

export interface IntentFeatures {
  /** Enables legacy message commands and therefore privileged message content access. */
  prefixCommands?: boolean;
}

/**
 * Keep gateway privileges derived from enabled features. Slash commands need
 * only Guilds; prefix commands additionally require guild messages and the
 * privileged MessageContent intent. GuildMembers is intentionally not requested.
 */
export function createIntents({
  prefixCommands = false,
}: IntentFeatures = {}): GatewayIntentBits[] {
  const values = [GatewayIntentBits.Guilds];
  if (prefixCommands) {
    values.push(GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent);
  }
  return values;
}

// The generator renders this feature flag to false when prefix commands are omitted.
export const PREFIX_COMMANDS_ENABLED = true;
export const intents = createIntents({ prefixCommands: PREFIX_COMMANDS_ENABLED });
