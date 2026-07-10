import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { Events, RESTEvents } from "discord.js";
import { incrementMetric, installMetricsHooks, renderMetrics, resetMetrics } from "./operations";

process.env.DISCORD_TOKEN ??= "test-token";
const { client } = await import("../bot/client");

beforeEach(() => resetMetrics());
afterEach(() => resetMetrics());

describe("operations metrics", () => {
  test("renders label-free counters and gauges", () => {
    incrementMetric("commands_total", 2);
    incrementMetric("command_failures_total");
    const output = renderMetrics(client);
    expect(output).toContain("volt_commands_total 2");
    expect(output).toContain("volt_command_failures_total 1");
    expect(output).toContain("volt_ready");
    expect(output).toContain("volt_uptime_seconds");
    expect(output).toContain("volt_cooldown_entries");
    // No high-cardinality labels are ever emitted.
    expect(output).not.toContain("userId");
    expect(output).not.toContain("guildId");
    expect(output).not.toContain("command=");
    expect(output).not.toContain("component=");
  });

  test("owns reconnect and REST rate-limit listeners idempotently", () => {
    const reconnectBefore = client.listenerCount(Events.ShardReconnecting);
    const rateLimitBefore = client.rest.listenerCount(RESTEvents.RateLimited);
    const cleanup = installMetricsHooks(client);
    expect(installMetricsHooks(client)).toBe(cleanup);
    expect(client.listenerCount(Events.ShardReconnecting)).toBe(reconnectBefore + 1);
    expect(client.rest.listenerCount(RESTEvents.RateLimited)).toBe(rateLimitBefore + 1);

    client.emit(Events.ShardReconnecting, 0);
    client.rest.emit(RESTEvents.RateLimited, {} as never);
    const output = renderMetrics(client);
    expect(output).toContain("volt_discord_reconnects_total 1");
    expect(output).toContain("volt_discord_rest_rate_limits_total 1");

    cleanup();
    expect(client.listenerCount(Events.ShardReconnecting)).toBe(reconnectBefore);
    expect(client.rest.listenerCount(RESTEvents.RateLimited)).toBe(rateLimitBefore);
  });
});
