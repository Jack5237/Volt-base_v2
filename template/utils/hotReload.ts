import { client } from "../bot/client";
import { loadCommands } from "../bot/loaders/command.loader";
import { loadEvents } from "../bot/loaders/event.loader";
import { loadPrefixCommands } from "../bot/loaders/prefix.loader";
import { logger } from "./logger";
import path from "path";

// Watch directories
const watchDirs = ["bot/commands", "bot/events", "bot/prefix"];

export function startHotReload() {
  if (process.env.NODE_ENV !== "development") return;

  logger.info("Hot reload enabled. Watching for changes...");

  const watcher = (event: string, filename: string) => {
    if (!filename || !filename.endsWith(".ts")) return;

    logger.info(`Detected change in ${filename}, reloading modules...`);

    // In Bun, we can clear the require cache or simply rely on re-importing if we invalidate it.
    // However, since we are using explicit loaders, we can re-run them.
    // We need to bust the cache for the changed file.

    const absolutePath = path.resolve(process.cwd(), filename);
    Loader.registry.delete(absolutePath); // Bun's module cache specific?
    // Actually Bun's require.cache equivalent is `Loader.registry` in some contexts but `require.cache` works in Bun for CommonJS compatibility
    // But for ES modules (which we are using), it's trickier.
    // The easiest way in Bun is `bun --hot` which handles the file update.
    // If usage of `bun --hot` is assumed, we just need to re-run loaders when the file updates.

    // We will assume `bun --hot` is NOT automatically re-running our logic hooks (like client.commands.set).
    // So we re-run the loaders.

    // Determine what to reload
    if (filename.includes("commands")) {
      client.commands.clear();
      loadCommands();
    } else if (filename.includes("events")) {
      client.removeAllListeners();
      loadEvents();
    } else if (filename.includes("prefix")) {
      client.prefixCommands.clear();
      loadPrefixCommands();
    }
  };

  // Basic fs.watch isn't recursive on Linux usually, but on Windows/Mac it is.
  // We can just watch the ./bot folder recursively.
  import("fs").then((fs) => {
    fs.watch("./bot", { recursive: true }, (event, filename) => {
      if (filename) watcher(event, filename);
    });
  });
}
