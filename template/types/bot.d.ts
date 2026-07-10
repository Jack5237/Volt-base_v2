import type {
  AutocompleteInteraction,
  ChatInputCommandInteraction,
  Client,
  ClientEvents,
  Collection,
  Message,
  MessageComponentInteraction,
  ModalSubmitInteraction,
  PermissionResolvable,
  SlashCommandBuilder,
  SlashCommandOptionsOnlyBuilder,
  SlashCommandSubcommandsOnlyBuilder,
} from "discord.js";

export interface BotClient extends Client {
  commands: Collection<string, SlashCommand>;
  prefixCommands: Collection<string, PrefixCommand>;
  components: Collection<string, ComponentHandler>;
  cooldowns: CooldownStore;
  config: BotConfig;
  runtime: RuntimeState;
}

export interface RuntimeState {
  acceptingWork: boolean;
  modulesLoaded: boolean;
  startedAt: number;
}

export type SlashCommandData =
  | SlashCommandBuilder
  | SlashCommandOptionsOnlyBuilder
  | SlashCommandSubcommandsOnlyBuilder
  | Omit<SlashCommandBuilder, "addSubcommand" | "addSubcommandGroup">;

export interface SlashCommand {
  data: SlashCommandData;
  /** Cooldown in seconds between attempts per user. Omit for no cooldown. */
  cooldown?: number;
  permissions?: PermissionResolvable[];
  guildOnly?: boolean;
  execute: (interaction: ChatInputCommandInteraction, client: BotClient) => Promise<void>;
  autocomplete?: (interaction: AutocompleteInteraction, client: BotClient) => Promise<void>;
}

export interface PrefixCommand {
  name: string;
  description?: string;
  aliases?: string[];
  execute: (message: Message, args: string[], client: BotClient) => Promise<void>;
}

export interface BotEvent<K extends keyof ClientEvents> {
  name: K;
  once?: boolean;
  execute: (client: BotClient, ...args: ClientEvents[K]) => Promise<void>;
}

export interface ComponentHandler {
  customId: string;
  regex?: boolean;
  execute: (
    interaction: MessageComponentInteraction | ModalSubmitInteraction,
    client: BotClient,
  ) => Promise<void>;
}

export interface BotConfig {
  prefix: string;
  token: string;
}

export interface CooldownKey {
  command: string;
  userId: string;
  guildId?: string;
}

/**
 * Single-process cooldown store. `consume` returns retry-after milliseconds
 * (0 means allowed). To scale horizontally, swap in a distributed adapter — see
 * `docs/adr/0007-distributed-state.md`; that is an intentional extension point,
 * not part of the default in-memory path.
 */
export interface CooldownStore {
  consume(key: CooldownKey, durationMs: number, now?: number): number;
  clear?(): void;
  readonly size?: number;
}
