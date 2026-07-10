/**
 * Hot reload strategy.
 *
 * The `dev` script runs the bot with `bun --hot index.ts`. Bun's `--hot` flag
 * already watches the whole module graph and re-evaluates changed modules in
 * place, re-running `index.ts` (and therefore the loaders) on every save.
 *
 * A hand-rolled file watcher on top of that would double up: both Bun and our
 * watcher would react to the same change, re-binding events and re-registering
 * commands twice.
 *
 * The correct, simplest fix is therefore to NOT run a custom watcher and instead
 * make the loaders idempotent (see command/event/prefix loaders): each loader
 * builds replacement registries transactionally; the event loader removes only
 * listeners it owns before binding replacements. Process hooks are also guarded
 * against repeat registration.
 *
 * This helper is intentionally a no-op. It stays as a named export so `index.ts`
 * has a single, documented place to hook in an alternative reload mechanism if a
 * user ever runs without `bun --hot`.
 */
import { logger } from "./logger";

export function startHotReload(): void {
  // Intentionally a no-op: `bun --hot` (see the `dev` script) handles reloading,
  // and the loaders are idempotent, so no custom watcher is needed.
  logger.debug("Hot reload handled by `bun --hot`; loaders are idempotent on re-run.");
}
