import { styleText } from "node:util";

export type Level = "debug" | "info" | "warn" | "error";
export interface LogContext {
  service?: string;
  version?: string;
  environment?: string;
  shard?: number;
  guild?: string;
  command?: string;
  component?: string;
  event?: string;
  interactionId?: string;
  durationMs?: number;
  [key: string]: unknown;
}

const LEVEL_ORDER: Record<Level, number> = { debug: 0, info: 1, warn: 2, error: 3 };
const SENSITIVE_KEY = /^(?:authorization|cookie|set-cookie|token|.*_token|password|secret)$/i;
const TOKEN_PATTERN = /(?:Bot\s+)?[\w-]{20,}\.[\w-]{6,}\.[\w-]{20,}/g;
const REDACTED = "[REDACTED]";

function resolveLevel(): Level {
  const raw = (process.env.LOG_LEVEL || "info").toLowerCase();
  return raw === "debug" || raw === "info" || raw === "warn" || raw === "error" ? raw : "info";
}

function usePretty(): boolean {
  const format = (process.env.LOG_FORMAT || "").toLowerCase();
  if (format === "pretty") return true;
  if (format === "json") return false;
  return Boolean(process.stdout.isTTY);
}

function color(style: string, value: string): string {
  try {
    return styleText(style as Parameters<typeof styleText>[0], value);
  } catch {
    return value;
  }
}

function redactString(value: string): string {
  let result = value.replace(TOKEN_PATTERN, REDACTED);
  const secrets = [process.env.DISCORD_TOKEN, process.env.AUTHORIZATION]
    .filter((secret): secret is string => Boolean(secret && secret.length >= 3))
    .sort((a, b) => b.length - a.length);
  for (const secret of secrets) result = result.split(secret).join(REDACTED);
  return result;
}

function sanitize(value: unknown, key = "", seen = new WeakSet<object>()): unknown {
  if (SENSITIVE_KEY.test(key)) return REDACTED;
  if (typeof value === "string") return redactString(value);
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Error) {
    return {
      name: value.name,
      message: redactString(value.message),
      stack: value.stack ? redactString(value.stack) : undefined,
      cause: value.cause === undefined ? undefined : sanitize(value.cause, "cause", seen),
    };
  }
  if (typeof value !== "object" || value === null) return value;
  if (seen.has(value)) return "[Circular]";
  seen.add(value);
  if (Array.isArray(value)) return value.map((entry) => sanitize(entry, "", seen));
  const output: Record<string, unknown> = {};
  for (const [childKey, childValue] of Object.entries(value)) {
    output[childKey] = sanitize(childValue, childKey, seen);
  }
  return output;
}

function baseContext(): LogContext {
  return {
    service: process.env.SERVICE_NAME || "volt-bot",
    version: process.env.SERVICE_VERSION || process.env.npm_package_version || "unknown",
    environment: process.env.NODE_ENV || "development",
    ...(process.env.SHARD_ID && /^\d+$/.test(process.env.SHARD_ID)
      ? { shard: Number(process.env.SHARD_ID) }
      : {}),
  };
}

function messageAndData(args: unknown[]): { msg: string; data?: unknown; err?: unknown } {
  const strings = args.filter((arg) => typeof arg === "string") as string[];
  const rest = args.filter((arg) => typeof arg !== "string");
  const errors = rest.filter((arg) => arg instanceof Error);
  const data = rest.filter((arg) => !(arg instanceof Error));
  return {
    msg: redactString(strings.join(" ")),
    ...(data.length === 1
      ? { data: sanitize(data[0]) }
      : data.length > 1
        ? { data: sanitize(data) }
        : {}),
    ...(errors.length === 1
      ? { err: sanitize(errors[0]) }
      : errors.length > 1
        ? { err: sanitize(errors) }
        : {}),
  };
}

function emit(level: Level, context: LogContext, args: unknown[]): void {
  if (LEVEL_ORDER[level] < LEVEL_ORDER[resolveLevel()]) return;
  const now = new Date();
  const content = messageAndData(args);
  const record = sanitize({
    level,
    time: now.toISOString(),
    ...baseContext(),
    ...context,
    ...content,
  });
  const sink = level === "warn" || level === "error" ? console.error : console.log;

  if (usePretty()) {
    const label = color(
      level === "error" ? "red" : level === "warn" ? "yellow" : "cyan",
      level.toUpperCase(),
    );
    const serialized =
      content.data || content.err
        ? ` ${JSON.stringify(sanitize({ data: content.data, err: content.err }))}`
        : "";
    sink(`${now.toISOString()} ${label} ${content.msg}${serialized}`);
    return;
  }
  sink(JSON.stringify(record));
}

export interface Logger {
  debug: (...args: unknown[]) => void;
  info: (...args: unknown[]) => void;
  warn: (...args: unknown[]) => void;
  error: (...args: unknown[]) => void;
  child: (context: LogContext) => Logger;
}

export function createLogger(context: LogContext = {}): Logger {
  return {
    debug: (...args) => emit("debug", context, args),
    info: (...args) => emit("info", context, args),
    warn: (...args) => emit("warn", context, args),
    error: (...args) => emit("error", context, args),
    child: (extra) => createLogger({ ...context, ...extra }),
  };
}

export const logger = createLogger();
