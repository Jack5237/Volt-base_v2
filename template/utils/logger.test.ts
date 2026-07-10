import { afterEach, expect, test } from "bun:test";
import { logger } from "./logger";

const originalEnv = { ...process.env };
const originalLog = console.log;
const originalError = console.error;

afterEach(() => {
  console.log = originalLog;
  console.error = originalError;
  for (const key of Object.keys(process.env)) {
    if (!(key in originalEnv)) Reflect.deleteProperty(process.env, key);
  }
  Object.assign(process.env, originalEnv);
});

/** Capture everything written to console.log + console.error. */
function spyConsole(): string[] {
  const lines: string[] = [];
  console.log = (...args: unknown[]) => lines.push(args.join(" "));
  console.error = (...args: unknown[]) => lines.push(args.join(" "));
  return lines;
}

function firstLine(lines: string[]): string {
  const line = lines[0];
  if (line === undefined) throw new Error("Expected the logger to emit a line.");
  return line;
}

test("respects LOG_LEVEL filtering (warn drops debug/info)", () => {
  process.env.LOG_LEVEL = "warn";
  process.env.LOG_FORMAT = "json";
  const lines = spyConsole();

  logger.debug("d");
  logger.info("i");
  logger.warn("w");
  logger.error("e");

  expect(lines.length).toBe(2);
  expect(lines.join("\n")).toContain('"msg":"w"');
  expect(lines.join("\n")).toContain('"msg":"e"');
});

test("default level is info (debug suppressed)", () => {
  process.env.LOG_LEVEL = undefined;
  process.env.LOG_FORMAT = "json";
  const lines = spyConsole();

  logger.debug("nope");
  logger.info("yes");

  expect(lines.length).toBe(1);
  expect(lines[0]).toContain('"msg":"yes"');
});

test("JSON mode emits valid parseable JSON with level/time/msg", () => {
  process.env.LOG_LEVEL = "debug";
  process.env.LOG_FORMAT = "json";
  const lines = spyConsole();

  logger.info("hello");

  expect(lines.length).toBe(1);
  const parsed = JSON.parse(firstLine(lines));
  expect(parsed.level).toBe("info");
  expect(parsed.msg).toBe("hello");
  expect(typeof parsed.time).toBe("string");
});

test("JSON mode serializes Error args safely", () => {
  process.env.LOG_LEVEL = "debug";
  process.env.LOG_FORMAT = "json";
  const lines = spyConsole();

  logger.error("boom", new Error("kaboom"));

  const parsed = JSON.parse(firstLine(lines));
  expect(parsed.msg).toBe("boom");
  expect(parsed.err.name).toBe("Error");
  expect(parsed.err.message).toBe("kaboom");
  expect(typeof parsed.err.stack).toBe("string");
});

test("JSON mode handles circular references without throwing", () => {
  process.env.LOG_LEVEL = "debug";
  process.env.LOG_FORMAT = "json";
  const lines = spyConsole();

  const circular: Record<string, unknown> = { a: 1 };
  circular.self = circular;

  expect(() => logger.info("circ", circular)).not.toThrow();
  const parsed = JSON.parse(firstLine(lines));
  expect(parsed.data.self).toBe("[Circular]");
});

test("redacts sensitive keys, configured secrets, and token-shaped strings", () => {
  process.env.LOG_LEVEL = "debug";
  process.env.LOG_FORMAT = "json";
  process.env.DISCORD_TOKEN = "fixture-secret-token";
  const lines = spyConsole();

  logger.error("request fixture-secret-token", {
    authorization: "Bot should-not-appear",
    nested: { cookie: "session=private", safe: "visible" },
    token: "another-private-value",
  });

  const line = firstLine(lines);
  expect(line).not.toContain("fixture-secret-token");
  expect(line).not.toContain("should-not-appear");
  expect(line).not.toContain("session=private");
  expect(line).toContain("[REDACTED]");
  expect(line).toContain("visible");
});

test("child logger emits operational context and error cause", () => {
  process.env.LOG_LEVEL = "debug";
  process.env.LOG_FORMAT = "json";
  process.env.NODE_ENV = "production";
  process.env.SERVICE_VERSION = "1.2.3";
  const lines = spyConsole();

  logger
    .child({
      environment: "production",
      command: "ping",
      guild: "guild",
      interactionId: "request",
    })
    .error("failed", new Error("outer", { cause: new Error("inner") }));
  const parsed = JSON.parse(firstLine(lines));
  expect(parsed).toMatchObject({
    service: "volt-bot",
    version: "1.2.3",
    environment: "production",
    command: "ping",
    guild: "guild",
    interactionId: "request",
    err: { message: "outer", cause: { message: "inner" } },
  });
});
