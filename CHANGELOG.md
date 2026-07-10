# Changelog

All notable changes to this project are documented here. This project adheres to
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Production-hardening pass

- **Logging**: Replaced Pino with a Bun-native, zero-dependency logger. Removed
  `pino`, `pino-pretty`, and `dotenv` from the generated bot's dependencies.
  Logging is configurable via `LOG_LEVEL` and `LOG_FORMAT`.
- **Component dispatch**: Working button/select/modal component handling via
  file-based loaders.
- **Middleware**: Added cooldown and permission middleware for commands.
- **Tooling**: Adopted [Biome](https://biomejs.dev/) for linting and formatting
  (`bun run lint` / `bun run format`), replacing ad-hoc formatting.
- **CI**: Added zero-cost GitHub Actions workflows for both the scaffolder repo and
  generated bots with locked installs, authoritative checks, audit, package validation,
  least-privilege permissions, timeouts, and in-progress run cancellation.
- **Supply chain**: Added CodeQL, dependency review, secret scanning, scheduled advisory routing,
  Dependabot, exact action/runtime pins, SBOM generation, artifact attestations, and npm provenance.
- **Packaging**: Added complete npm metadata, a full prepack gate, committed-build parity check, and
  exact-tarball installation/invocation verification before publication.
- **Operations**: Added health/readiness probes, bounded Prometheus metrics, supervisor/deployment,
  rollback, incident, security, release, upgrade, and architectural decision documentation.
- **Security**: Overrode vulnerable transitive `undici@6.24.1` with compatible `6.27.0`; audit now
  reports no known vulnerabilities.
- **Slash commands**: Registration moved to an explicit `bun run deploy` script
  (`scripts/deploy-commands.ts`) instead of registering on the `ready` event.
- **Config**: Added `GUILD_ID` support and typed environment access.
- **Docs**: Refreshed READMEs and added `CONTRIBUTING.md` and `.editorconfig`.
