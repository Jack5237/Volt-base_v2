import {
  Collection,
  CommandInteraction,
  SlashCommandBuilder,
  ClientEvents,
  Message,
  Client,
  ChatInputCommandInteraction,
} from "discord.js";

export interface BotClient extends Client {
  commands: Collection<string, SlashCommand>;
  prefixCommands: Collection<string, PrefixCommand>;
  components: Collection<string, ComponentHandler>;
  config: BotConfig;
}

export interface SlashCommand {
  data: SlashCommandBuilder | any;
  execute: (
    interaction: ChatInputCommandInteraction,
    client: BotClient
  ) => Promise<void>;
}

export interface PrefixCommand {
  name: string;
  description?: string;
  aliases?: string[];
  execute: (
    message: Message,
    args: string[],
    client: BotClient
  ) => Promise<void>;
}

export interface BotEvent<K extends keyof ClientEvents> {
  name: K;
  once?: boolean;
  execute: (client: BotClient, ...args: ClientEvents[K]) => Promise<void>;
}

export interface ComponentHandler {
  customId: string; // Can be regex or exact string
  execute: (interaction: any, client: BotClient) => Promise<void>;
}

export interface BotConfig {
  prefix: string;
  token: string;
}
