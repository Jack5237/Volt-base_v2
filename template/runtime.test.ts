import { describe, expect, mock, test } from "bun:test";

process.env.DISCORD_TOKEN ??= "test-token";
process.env.CLIENT_ID ??= "12345678901234567";
process.env.HEALTH_PORT = "0";
process.env.LOG_LEVEL = "error";
const { createShutdown } = await import("./index");

describe("createShutdown", () => {
  test("is idempotent and preserves a signal exit status", async () => {
    const destroy = mock(async () => {});
    const stopOperations = mock(async () => {});
    const shutdown = createShutdown({ destroy, stopOperations, timeoutMs: 100 });
    const first = shutdown("SIGTERM", 143);
    const second = shutdown("SIGINT", 130);
    expect(first).toBe(second);
    expect(await first).toBe(143);
    expect(destroy).toHaveBeenCalledTimes(1);
    expect(stopOperations).toHaveBeenCalledTimes(1);
  });

  test("turns cleanup failure into nonzero status", async () => {
    const shutdown = createShutdown({
      destroy: async () => {
        throw new Error("cleanup");
      },
      stopOperations: async () => {},
      timeoutMs: 100,
    });
    expect(await shutdown("test", 0)).toBe(1);
  });

  test("enforces the cleanup deadline", async () => {
    const shutdown = createShutdown({
      destroy: () => new Promise(() => {}),
      stopOperations: async () => {},
      timeoutMs: 5,
    });
    expect(await shutdown("timeout", 0)).toBe(1);
  });
});
