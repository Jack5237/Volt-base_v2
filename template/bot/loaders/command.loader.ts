import { Collection } from "discord.js";
import type { BotClient, SlashCommand } from "../../types/bot";
import { loadFiles } from "../../utils/fileLoader";
import { logger } from "../../utils/logger";
import { client } from "../client";
import {
  defaultImporter,
  type LoadFailure,
  type LoadReport,
  type ModuleImporter,
  ModuleLoadError,
  reason,
  report,
} from "./report";

export interface CommandLoaderOptions {
  target?: BotClient;
  directory?: string;
  files?: string[];
  importer?: ModuleImporter;
}

export async function loadCommands(options: CommandLoaderOptions = {}): Promise<LoadReport> {
  const target = options.target ?? client;
  const startedAt = performance.now();
  const files = options.files ?? (await loadFiles(options.directory ?? "./bot/commands"));
  const importer = options.importer ?? defaultImporter;
  const next = new Collection<string, SlashCommand>();
  const failures: LoadFailure[] = [];

  for (const file of files) {
    try {
      const command = (await importer(file)).default as SlashCommand | undefined;
      const name = command?.data?.name;
      if (!command || typeof name !== "string" || !name || typeof command.execute !== "function") {
        throw new TypeError("default export must define data.name and execute().");
      }
      if (next.has(name)) throw new Error(`Duplicate slash command name: ${name}`);
      next.set(name, command);
    } catch (error) {
      failures.push({ file, reason: reason(error) });
    }
  }

  const result = report("commands", files.length, next.size, startedAt, failures);
  if (failures.length)
    throw new ModuleLoadError("Slash command loading failed; registry unchanged.", result);
  target.commands = next;
  logger.info("Loaded slash commands", { count: next.size, durationMs: result.durationMs });
  return result;
}
