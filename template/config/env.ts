/** Strict, dependency-free runtime configuration parsing. */

type Environment = Record<string, string | undefined>;

export type RuntimeEnvironment = "development" | "test" | "production";
export type LogLevel = "debug" | "info" | "warn" | "error";
export type LogFormat = "pretty" | "json";

export interface RuntimeEnv {
  readonly TOKEN: string;
  readonly PREFIX: string;
  readonly CLIENT_ID: string;
  readonly GUILD_ID?: string;
  readonly AUTO_DEPLOY: boolean;
  readonly LOG_LEVEL: LogLevel;
  readonly LOG_FORMAT: LogFormat;
  readonly NODE_ENV: RuntimeEnvironment;
  readonly HEALTH_HOST: string;
  /** 0 disables the optional HTTP health server. */
  readonly HEALTH_PORT: number;
  readonly STARTUP_TIMEOUT_MS: number;
  readonly SHUTDOWN_TIMEOUT_MS: number;
  readonly diagnostics: readonly string[];
}

const SNOWFLAKE = /^\d{17,20}$/;

function required(source: Environment, key: string): string {
  const value = source[key]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}.`);
  }
  return value;
}

function optional(source: Environment, key: string, fallback = ""): string {
  const value = source[key];
  return value === undefined || value === "" ? fallback : value.trim();
}

function oneOf<const T extends readonly string[]>(
  source: Environment,
  key: string,
  values: T,
  fallback: T[number],
): T[number] {
  const value = optional(source, key, fallback).toLowerCase();
  if (!values.includes(value)) {
    throw new Error(`Invalid ${key}; expected one of: ${values.join(", ")}.`);
  }
  return value as T[number];
}

function boolean(source: Environment, key: string, fallback: boolean): boolean {
  const value = optional(source, key);
  if (!value) return fallback;
  if (value === "true") return true;
  if (value === "false") return false;
  throw new Error(`Invalid ${key}; expected true or false.`);
}

function integer(
  source: Environment,
  key: string,
  fallback: number,
  { min, max }: { min: number; max: number },
): number {
  const value = optional(source, key);
  if (!value) return fallback;
  if (!/^\d+$/.test(value)) {
    throw new Error(`Invalid ${key}; expected an integer from ${min} to ${max}.`);
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(`Invalid ${key}; expected an integer from ${min} to ${max}.`);
  }
  return parsed;
}

function snowflake(source: Environment, key: string): string | undefined {
  const value = optional(source, key);
  if (!value) return undefined;
  if (!SNOWFLAKE.test(value)) {
    throw new Error(`Invalid ${key}; expected a Discord snowflake.`);
  }
  return value;
}

export function loadEnv(source: Environment = process.env): RuntimeEnv {
  const token = required(source, "DISCORD_TOKEN");
  const prefix = optional(source, "PREFIX", "!");
  if (prefix.length < 1 || prefix.length > 10 || /[\r\n\0]/.test(prefix)) {
    throw new Error("Invalid PREFIX; expected 1-10 characters without control characters.");
  }

  const nodeEnv = oneOf(
    source,
    "NODE_ENV",
    ["development", "test", "production"] as const,
    "development",
  );
  const clientId = snowflake(source, "CLIENT_ID") ?? "";
  const guildId = snowflake(source, "GUILD_ID");
  const autoDeploy = boolean(source, "AUTO_DEPLOY", false);
  const diagnostics: string[] = [];
  const healthHost = optional(source, "HEALTH_HOST", "127.0.0.1");
  if (!/^[a-zA-Z0-9.:[\]-]+$/.test(healthHost)) {
    throw new Error("Invalid HEALTH_HOST.");
  }

  if (!clientId) diagnostics.push("CLIENT_ID is not set; command deployment is unavailable.");
  if (autoDeploy && !guildId) {
    throw new Error("AUTO_DEPLOY=true requires GUILD_ID to limit startup deployment to a guild.");
  }
  if (autoDeploy && !clientId) {
    throw new Error("AUTO_DEPLOY=true requires CLIENT_ID.");
  }

  return Object.freeze({
    TOKEN: token,
    PREFIX: prefix,
    CLIENT_ID: clientId,
    GUILD_ID: guildId,
    AUTO_DEPLOY: autoDeploy,
    LOG_LEVEL: oneOf(source, "LOG_LEVEL", ["debug", "info", "warn", "error"] as const, "info"),
    LOG_FORMAT: oneOf(source, "LOG_FORMAT", ["pretty", "json"] as const, "json"),
    NODE_ENV: nodeEnv,
    HEALTH_HOST: healthHost,
    // Opt-in: 0 disables the health/metrics server. Set a port to enable it.
    HEALTH_PORT: integer(source, "HEALTH_PORT", 0, { min: 0, max: 65_535 }),
    STARTUP_TIMEOUT_MS: integer(source, "STARTUP_TIMEOUT_MS", 30_000, {
      min: 1_000,
      max: 300_000,
    }),
    SHUTDOWN_TIMEOUT_MS: integer(source, "SHUTDOWN_TIMEOUT_MS", 10_000, {
      min: 1_000,
      max: 120_000,
    }),
    diagnostics: Object.freeze(diagnostics),
  });
}

/** Deploy-time validation is deliberately separate from runtime requirements. */
export function requireDeployEnv(config: RuntimeEnv): RuntimeEnv & { readonly CLIENT_ID: string } {
  if (!config.CLIENT_ID) {
    throw new Error("CLIENT_ID is required to deploy commands.");
  }
  return config as RuntimeEnv & { readonly CLIENT_ID: string };
}

export const env = loadEnv();

export type Env = typeof env;
