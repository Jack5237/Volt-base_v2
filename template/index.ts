import { client } from "./bot/client";
import { loadCommands } from "./bot/loaders/command.loader";
import { loadComponents } from "./bot/loaders/component.loader";
import { loadEvents, removeOwnedEventListeners } from "./bot/loaders/event.loader";
import { loadPrefixCommands } from "./bot/loaders/prefix.loader";
import { env } from "./config/env";
import { startHotReload } from "./utils/hotReload";
import { logger } from "./utils/logger";
import {
  installMetricsHooks,
  type OperationsServer,
  startOperationsServer,
} from "./utils/operations";

export interface RuntimeDependencies {
  destroy: () => Promise<void> | void;
  stopOperations: () => Promise<void> | void;
  timeoutMs: number;
}

export function createShutdown(dependencies: RuntimeDependencies) {
  let shutdownPromise: Promise<number> | undefined;
  return (reason: string, exitCode: number): Promise<number> => {
    if (shutdownPromise) return shutdownPromise;
    shutdownPromise = (async () => {
      logger.info("Runtime shutdown started", { reason, exitCode });
      client.runtime.acceptingWork = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([
          Promise.all([dependencies.destroy(), dependencies.stopOperations()]),
          new Promise<never>((_, reject) => {
            timer = setTimeout(
              () => reject(new Error(`Shutdown exceeded ${dependencies.timeoutMs}ms.`)),
              dependencies.timeoutMs,
            );
          }),
        ]);
        logger.info("Runtime shutdown complete", { reason, exitCode });
        return exitCode;
      } catch (error) {
        logger.error("Runtime shutdown failed", { reason }, error);
        return exitCode === 0 ? 1 : exitCode;
      } finally {
        if (timer) clearTimeout(timer);
      }
    })();
    return shutdownPromise;
  };
}

async function withTimeout<T>(work: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} exceeded ${timeoutMs}ms.`)), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

let operations: OperationsServer | undefined;
let stopMetrics: (() => void) | undefined;
const LIFECYCLE_INSTALLED = Symbol.for("volt.runtime.lifecycle-installed");

export async function main(): Promise<void> {
  logger.info("Starting Volt-Base Bot");
  for (const diagnostic of env.diagnostics) logger.warn(diagnostic);

  await loadCommands();
  await loadEvents();
  await loadPrefixCommands();
  await loadComponents();
  client.runtime.modulesLoaded = true;

  // Bun can re-evaluate the entry module under --hot while preserving the live client.
  // Reload registries above, but never start a second gateway login or operations server.
  if (client.isReady()) {
    logger.info("Runtime modules reloaded");
    return;
  }

  stopMetrics = installMetricsHooks(client);
  operations = startOperationsServer(client, env);
  await withTimeout(client.login(client.config.token), env.STARTUP_TIMEOUT_MS, "Discord login");
  // If shutdown began while we were logging in, stop here instead of starting new work.
  if (!client.runtime.acceptingWork) return;
  startHotReload();
}

export function installProcessLifecycle(): void {
  const shared = globalThis as typeof globalThis & { [LIFECYCLE_INSTALLED]?: boolean };
  if (shared[LIFECYCLE_INSTALLED]) return;
  shared[LIFECYCLE_INSTALLED] = true;
  const shutdown = createShutdown({
    destroy: () => {
      stopMetrics?.();
      removeOwnedEventListeners(client);
      return client.destroy();
    },
    stopOperations: () => operations?.stop(),
    timeoutMs: env.SHUTDOWN_TIMEOUT_MS,
  });
  const stop = (reason: string, code: number) => {
    process.exitCode = code;
    void shutdown(reason, code).then((finalCode) => {
      process.exitCode = finalCode;
    });
  };

  process.once("SIGINT", () => stop("SIGINT", 130));
  process.once("SIGTERM", () => stop("SIGTERM", 143));
  // Log-only: a single stray floating promise should not take down the whole bot.
  // Use `on` (not `once`) so the handler survives repeated rejections.
  process.on("unhandledRejection", (error) => {
    logger.error("Unhandled promise rejection (non-fatal)", error);
  });
  // An uncaught exception leaves the process in an unknown state — shut down.
  // `on` (not `once`) keeps the handler installed if another fires during shutdown.
  process.on("uncaughtException", (error) => {
    logger.error("Fatal uncaught exception", error);
    stop("uncaughtException", 1);
  });
}

if (import.meta.main) {
  installProcessLifecycle();
  main().catch(async (error) => {
    logger.error("Fatal startup failure", error);
    client.runtime.acceptingWork = false;
    client.runtime.modulesLoaded = false;
    process.exitCode = 1;
    try {
      client.destroy();
      await operations?.stop();
    } catch (cleanupError) {
      logger.error("Startup cleanup failed", cleanupError);
    }
  });
}
