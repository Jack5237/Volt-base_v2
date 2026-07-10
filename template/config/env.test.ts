import { describe, expect, test } from "bun:test";

process.env.DISCORD_TOKEN ??= "test-token";
const { loadEnv, requireDeployEnv } = await import("./env");

describe("loadEnv", () => {
  test("requires a token without exposing its value", () => {
    expect(() => loadEnv({})).toThrow("DISCORD_TOKEN");
    try {
      loadEnv({ DISCORD_TOKEN: "" });
    } catch (error) {
      expect(String(error)).not.toContain("test-token");
    }
  });

  test("returns production-safe defaults", () => {
    const config = loadEnv({ DISCORD_TOKEN: "test-token" });
    expect(config).toMatchObject({
      PREFIX: "!",
      CLIENT_ID: "",
      AUTO_DEPLOY: false,
      LOG_LEVEL: "info",
      LOG_FORMAT: "json",
      NODE_ENV: "development",
      HEALTH_HOST: "127.0.0.1",
      HEALTH_PORT: 0,
      STARTUP_TIMEOUT_MS: 30_000,
      SHUTDOWN_TIMEOUT_MS: 10_000,
    });
    expect(config.diagnostics).toHaveLength(1);
    expect(Object.isFrozen(config)).toBe(true);
  });

  test("parses all supported values", () => {
    const config = loadEnv({
      DISCORD_TOKEN: "abc",
      PREFIX: "??",
      CLIENT_ID: "12345678901234567",
      GUILD_ID: "123456789012345678",
      AUTO_DEPLOY: "true",
      LOG_LEVEL: "warn",
      LOG_FORMAT: "pretty",
      NODE_ENV: "production",
      HEALTH_HOST: "0.0.0.0",
      HEALTH_PORT: "8080",
      STARTUP_TIMEOUT_MS: "5000",
      SHUTDOWN_TIMEOUT_MS: "2000",
    });
    expect(config.CLIENT_ID).toBe("12345678901234567");
    expect(config.GUILD_ID).toBe("123456789012345678");
    expect(config.AUTO_DEPLOY).toBe(true);
    expect(config.HEALTH_PORT).toBe(8080);
    expect(config.diagnostics).toEqual([]);
  });

  test.each([
    ["CLIENT_ID", "123"],
    ["GUILD_ID", "not-a-snowflake"],
    ["AUTO_DEPLOY", "yes"],
    ["LOG_LEVEL", "verbose"],
    ["LOG_FORMAT", "xml"],
    ["NODE_ENV", "prod"],
    ["HEALTH_PORT", "70000"],
    ["STARTUP_TIMEOUT_MS", "1"],
    ["SHUTDOWN_TIMEOUT_MS", "forever"],
  ])("rejects malformed %s", (key, value) => {
    expect(() => loadEnv({ DISCORD_TOKEN: "secret-value", [key]: value })).toThrow(new RegExp(key));
  });

  test("requires guild and client IDs for auto-deploy", () => {
    expect(() => loadEnv({ DISCORD_TOKEN: "x", AUTO_DEPLOY: "true" })).toThrow(/GUILD_ID/);
    expect(() =>
      loadEnv({
        DISCORD_TOKEN: "x",
        AUTO_DEPLOY: "true",
        GUILD_ID: "12345678901234567",
      }),
    ).toThrow(/CLIENT_ID/);
  });

  test("separates deploy-only requirements", () => {
    const runtime = loadEnv({ DISCORD_TOKEN: "x" });
    expect(() => requireDeployEnv(runtime)).toThrow(/CLIENT_ID/);
    const deploy = loadEnv({ DISCORD_TOKEN: "x", CLIENT_ID: "12345678901234567" });
    expect(requireDeployEnv(deploy).CLIENT_ID).toBe("12345678901234567");
  });
});
