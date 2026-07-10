import type { ClientEvents } from "discord.js";
import type { BotClient, BotEvent } from "../../types/bot";
import { handleEventError } from "../../utils/errorBoundary";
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

interface OwnedListener {
  name: keyof ClientEvents;
  listener: (...args: unknown[]) => void;
  once: boolean;
}

const ownedListeners = new WeakMap<BotClient, OwnedListener[]>();

export interface EventLoaderOptions {
  target?: BotClient;
  directory?: string;
  files?: string[];
  importer?: ModuleImporter;
}

export async function loadEvents(options: EventLoaderOptions = {}): Promise<LoadReport> {
  const target = options.target ?? client;
  const startedAt = performance.now();
  const files = options.files ?? (await loadFiles(options.directory ?? "./bot/events"));
  const importer = options.importer ?? defaultImporter;
  const events = new Map<keyof ClientEvents, BotEvent<keyof ClientEvents>>();
  const failures: LoadFailure[] = [];

  for (const file of files) {
    try {
      const event = (await importer(file)).default as BotEvent<keyof ClientEvents> | undefined;
      if (!event?.name || typeof event.execute !== "function") {
        throw new TypeError("default export must define name and execute().");
      }
      if (events.has(event.name))
        throw new Error(`Duplicate event identity: ${String(event.name)}`);
      events.set(event.name, event);
    } catch (error) {
      failures.push({ file, reason: reason(error) });
    }
  }

  const result = report("events", files.length, events.size, startedAt, failures);
  if (failures.length)
    throw new ModuleLoadError("Event loading failed; listeners unchanged.", result);

  const previous = ownedListeners.get(target) ?? [];
  const next: OwnedListener[] = [...events.values()].map((event) => ({
    name: event.name,
    once: event.once === true,
    listener: (...args: unknown[]) => {
      void (event.execute as (client: BotClient, ...args: unknown[]) => Promise<void>)(
        target,
        ...args,
      ).catch((error) => handleEventError(String(event.name), error));
    },
  }));

  // Idempotent under `bun --hot`: drop our previously-owned listeners, then bind the
  // current set. `on`/`once` do not throw, so no compensating rollback is needed.
  for (const binding of previous) target.removeListener(binding.name, binding.listener);
  for (const binding of next) {
    if (binding.once) target.once(binding.name, binding.listener);
    else target.on(binding.name, binding.listener);
  }

  ownedListeners.set(target, next);
  logger.info("Loaded events", { count: events.size, durationMs: result.durationMs });
  return result;
}

export function removeOwnedEventListeners(target: BotClient = client): void {
  for (const binding of ownedListeners.get(target) ?? []) {
    target.removeListener(binding.name, binding.listener);
  }
  ownedListeners.delete(target);
}
