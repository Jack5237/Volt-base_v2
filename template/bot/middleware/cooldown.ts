import type { ChatInputCommandInteraction } from "discord.js";
import type { BotClient, CooldownKey, CooldownStore, SlashCommand } from "../../types/bot";

export interface CooldownResult {
  blocked: boolean;
  remaining?: number;
}

export interface MemoryCooldownOptions {
  maxEntries?: number;
  now?: () => number;
}

/**
 * Bounded single-process cooldown store. `consume` returns retry-after
 * milliseconds (0 means allowed). Expiry is lazy (checked per key) and memory is
 * bounded by `maxEntries` via earliest-expiry eviction — no periodic full scan.
 */
export class MemoryCooldownStore implements CooldownStore {
  readonly #entries = new Map<string, number>();
  readonly #maxEntries: number;
  readonly #now: () => number;

  constructor({ maxEntries = 10_000, now = Date.now }: MemoryCooldownOptions = {}) {
    if (!Number.isSafeInteger(maxEntries) || maxEntries < 1) {
      throw new RangeError("maxEntries must be a positive integer.");
    }
    this.#maxEntries = maxEntries;
    this.#now = now;
  }

  get size(): number {
    return this.#entries.size;
  }

  consume(key: CooldownKey, durationMs: number, now = this.#now()): number {
    if (!Number.isFinite(durationMs) || durationMs <= 0) return 0;
    const storageKey = JSON.stringify([key.command, key.guildId ?? "dm", key.userId]);
    const expiresAt = this.#entries.get(storageKey);
    // Lazy expiry: an expired entry simply falls through and is overwritten below.
    if (expiresAt !== undefined && expiresAt > now) return expiresAt - now;

    if (this.#entries.size >= this.#maxEntries) this.#evictEarliest();
    this.#entries.set(storageKey, now + durationMs);
    return 0;
  }

  prune(now = this.#now()): number {
    let removed = 0;
    for (const [key, expiresAt] of this.#entries) {
      if (expiresAt <= now) {
        this.#entries.delete(key);
        removed += 1;
      }
    }
    return removed;
  }

  clear(): void {
    this.#entries.clear();
  }

  #evictEarliest(): void {
    let earliestKey: string | undefined;
    let earliest = Number.POSITIVE_INFINITY;
    for (const [key, expiresAt] of this.#entries) {
      if (expiresAt < earliest) {
        earliestKey = key;
        earliest = expiresAt;
      }
    }
    if (earliestKey !== undefined) this.#entries.delete(earliestKey);
  }
}

/** Attempts consume quota. Failed command execution still consumes quota by policy. */
export function checkCooldown(
  client: BotClient,
  interaction: ChatInputCommandInteraction,
  command: SlashCommand,
): CooldownResult {
  const cooldownSeconds = command.cooldown ?? 0;
  if (cooldownSeconds <= 0) return { blocked: false };

  const retryAfterMs = client.cooldowns.consume(
    {
      command: command.data.name,
      userId: interaction.user.id,
      guildId: interaction.guildId ?? undefined,
    },
    cooldownSeconds * 1000,
  );
  return retryAfterMs > 0
    ? { blocked: true, remaining: Math.ceil(retryAfterMs / 1000) }
    : { blocked: false };
}
