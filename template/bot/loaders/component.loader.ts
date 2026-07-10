import { Collection } from "discord.js";
import type { BotClient, ComponentHandler } from "../../types/bot";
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

export interface ComponentLoaderOptions {
  target?: BotClient;
  directory?: string;
  files?: string[];
  importer?: ModuleImporter;
}

export async function loadComponents(options: ComponentLoaderOptions = {}): Promise<LoadReport> {
  const target = options.target ?? client;
  const startedAt = performance.now();
  const files = options.files ?? (await loadFiles(options.directory ?? "./bot/components"));
  const importer = options.importer ?? defaultImporter;
  const next = new Collection<string, ComponentHandler>();
  const failures: LoadFailure[] = [];

  for (const file of files) {
    try {
      const component = (await importer(file)).default as ComponentHandler | undefined;
      if (!component?.customId || typeof component.execute !== "function") {
        throw new TypeError("default export must define customId and execute().");
      }
      if (component.regex) new RegExp(component.customId);
      if (next.has(component.customId))
        throw new Error(`Duplicate component ID: ${component.customId}`);
      next.set(component.customId, component);
    } catch (error) {
      failures.push({ file, reason: reason(error) });
    }
  }

  const result = report("components", files.length, next.size, startedAt, failures);
  if (failures.length)
    throw new ModuleLoadError("Component loading failed; registry unchanged.", result);
  target.components = next;
  logger.info("Loaded components", { count: next.size, durationMs: result.durationMs });
  return result;
}
