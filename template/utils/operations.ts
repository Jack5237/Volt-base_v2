import { Events, RESTEvents } from "discord.js";
import type { RuntimeEnv } from "../config/env";
import type { BotClient } from "../types/bot";
import { logger } from "./logger";

type CounterName =
  | "commands_total"
  | "command_failures_total"
  | "components_total"
  | "component_failures_total"
  | "cooldown_denials_total"
  | "loader_failures_total"
  | "discord_reconnects_total"
  | "discord_rest_rate_limits_total";

const counters = new Map<CounterName, number>();
const hookCleanups = new WeakMap<BotClient, () => void>();

export function incrementMetric(name: CounterName, amount = 1): void {
  counters.set(name, (counters.get(name) ?? 0) + amount);
}

export function renderMetrics(client: BotClient): string {
  const lines = [
    "# HELP volt_ready Whether the Discord client is ready to accept work.",
    "# TYPE volt_ready gauge",
    `volt_ready ${isReady(client) ? 1 : 0}`,
    "# HELP volt_uptime_seconds Process uptime in seconds.",
    "# TYPE volt_uptime_seconds gauge",
    `volt_uptime_seconds ${Math.floor(process.uptime())}`,
    "# HELP volt_cooldown_entries Local cooldown store entries.",
    "# TYPE volt_cooldown_entries gauge",
    `volt_cooldown_entries ${client.cooldowns.size ?? 0}`,
  ];
  for (const [name, value] of [...counters].sort(([a], [b]) => a.localeCompare(b))) {
    lines.push(`# TYPE volt_${name} counter`, `volt_${name} ${value}`);
  }
  return `${lines.join("\n")}\n`;
}

export function isReady(client: BotClient): boolean {
  return client.runtime.acceptingWork && client.runtime.modulesLoaded && client.isReady();
}

/** Installs aggregate Discord connectivity hooks and returns an ownership-safe cleanup. */
export function installMetricsHooks(client: BotClient): () => void {
  const existing = hookCleanups.get(client);
  if (existing) return existing;
  const reconnect = () => incrementMetric("discord_reconnects_total");
  const rateLimited = () => incrementMetric("discord_rest_rate_limits_total");
  client.on(Events.ShardReconnecting, reconnect);
  client.rest.on(RESTEvents.RateLimited, rateLimited);
  const cleanup = () => {
    client.removeListener(Events.ShardReconnecting, reconnect);
    client.rest.removeListener(RESTEvents.RateLimited, rateLimited);
    hookCleanups.delete(client);
  };
  hookCleanups.set(client, cleanup);
  return cleanup;
}

/** Test-only reset for the module-local collector. */
export function resetMetrics(): void {
  counters.clear();
}

export interface OperationsServer {
  stop(): Promise<void>;
}

export function startOperationsServer(
  client: BotClient,
  config: RuntimeEnv,
): OperationsServer | undefined {
  if (config.HEALTH_PORT === 0) return undefined;
  const server = Bun.serve({
    hostname: config.HEALTH_HOST,
    port: config.HEALTH_PORT,
    fetch(request) {
      const path = new URL(request.url).pathname;
      if (path === "/live") return Response.json({ status: "live" });
      if (path === "/ready") {
        const ready = isReady(client);
        return Response.json(
          { status: ready ? "ready" : "not_ready" },
          { status: ready ? 200 : 503 },
        );
      }
      if (path === "/metrics") {
        return new Response(renderMetrics(client), {
          headers: { "content-type": "text/plain; version=0.0.4; charset=utf-8" },
        });
      }
      return new Response("Not found", { status: 404 });
    },
  });
  logger.info("Operations endpoint listening", { host: config.HEALTH_HOST, port: server.port });
  return { stop: () => server.stop(true) };
}
