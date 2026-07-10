export type LoaderKind = "commands" | "prefixCommands" | "components" | "events";

export interface LoadFailure {
  readonly file: string;
  readonly reason: string;
}

export interface LoadReport {
  readonly kind: LoaderKind;
  readonly discovered: number;
  readonly loaded: number;
  readonly durationMs: number;
  readonly warnings: readonly string[];
  readonly failures: readonly LoadFailure[];
}

export class ModuleLoadError extends Error {
  constructor(
    message: string,
    readonly report: LoadReport,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "ModuleLoadError";
  }
}

export type ModuleImporter = (file: string) => Promise<Record<string, unknown>>;

export function defaultImporter(file: string): Promise<Record<string, unknown>> {
  return import(`${file}?reload=${Date.now()}`);
}

export function report(
  kind: LoaderKind,
  discovered: number,
  loaded: number,
  startedAt: number,
  failures: LoadFailure[] = [],
  warnings: string[] = [],
): LoadReport {
  return Object.freeze({
    kind,
    discovered,
    loaded,
    durationMs: Math.max(0, performance.now() - startedAt),
    warnings: Object.freeze(warnings),
    failures: Object.freeze(failures),
  });
}

export function reason(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
