import { Client, Collection } from "discord.js";
import { env } from "../config/env";
import type { BotClient, ComponentHandler, PrefixCommand, SlashCommand } from "../types/bot";
import { intents } from "./intents";
import { MemoryCooldownStore } from "./middleware/cooldown";

export const client = new Client({
  intents: intents,
}) as BotClient;

// Initialize Collections
client.commands = new Collection<string, SlashCommand>();
client.prefixCommands = new Collection<string, PrefixCommand>();
client.components = new Collection<string, ComponentHandler>();
client.cooldowns = new MemoryCooldownStore();
client.config = {
  prefix: env.PREFIX,
  token: env.TOKEN,
};
client.runtime = {
  acceptingWork: true,
  modulesLoaded: false,
  startedAt: Date.now(),
};
