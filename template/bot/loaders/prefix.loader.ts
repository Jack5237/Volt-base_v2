import { Collection } from "discord.js";
import type { BotClient, PrefixCommand } from "../../types/bot";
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

export interface PrefixLoaderOptions {
  target?: BotClient;
  directory?: string;
  files?: string[];
  importer?: ModuleImporter;
}

export async function loadPrefixCommands(options: PrefixLoaderOptions = {}): Promise<LoadReport> {
  const target = options.target ?? client;
  const startedAt = performance.now();
  const files = options.files ?? (await loadFiles(options.directory ?? "./bot/prefix"));
  const importer = options.importer ?? defaultImporter;
  const next = new Collection<string, PrefixCommand>();
  const failures: LoadFailure[] = [];

  for (const file of files) {
    try {
      const command = (await importer(file)).default as PrefixCommand | undefined;
      if (!command?.name || typeof command.execute !== "function") {
        throw new TypeError("default export must define name and execute().");
      }
      const keys = [command.name, ...(command.aliases ?? [])].map((key) => key.toLowerCase());
      if (new Set(keys).size !== keys.length)
        throw new Error(`Duplicate aliases on command: ${command.name}`);
      for (const key of keys) {
        if (next.has(key)) throw new Error(`Duplicate prefix command or alias: ${key}`);
      }
      for (const key of keys) next.set(key, command);
    } catch (error) {
      failures.push({ file, reason: reason(error) });
    }
  }

  const result = report("prefixCommands", files.length, next.size, startedAt, failures);
  if (failures.length)
    throw new ModuleLoadError("Prefix command loading failed; registry unchanged.", result);
  target.prefixCommands = next;
  logger.info("Loaded prefix commands", { count: next.size, durationMs: result.durationMs });
  return result;
}
