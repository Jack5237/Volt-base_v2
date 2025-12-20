import { Client, Collection } from "discord.js";
import { intents } from "./intents";
import {
  BotClient,
  SlashCommand,
  PrefixCommand,
  ComponentHandler,
} from "../types/bot";
import { env } from "../config/env";

export const client = new Client({
  intents: intents,
}) as BotClient;

// Initialize Collections
client.commands = new Collection<string, SlashCommand>();
client.prefixCommands = new Collection<string, PrefixCommand>();
client.components = new Collection<string, ComponentHandler>();
client.config = {
  prefix: env.PREFIX,
  token: env.TOKEN,
};
