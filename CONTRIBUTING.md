# Contributing to Volt-Base

Thanks for your interest in improving Volt-Base! This is the scaffolder for a
Bun + Discord.js v14 bot starter (`create-volt-base`).

## Getting started

```bash
git clone https://github.com/Jack5237/Volt-base_v2.git
cd Volt-base_v2
bun install --frozen-lockfile
bun run check
```

- The **generator** lives in `bin/` and produces a project from `template/`.
- The **template** (`template/`) is the actual bot code copied to users. Changes to
  the generated bot go here.

## Development workflow

1. Create a feature branch off `main`.
2. Make your change. Keep the generator and template concerns separate.
3. Run `bun run check`, `bun run audit`, and `bun run package:verify`. The root gate includes the
   template and every generator variant; do not replace it with a narrower local check.
4. Open a pull request against `main` with a clear description.

## Conventions

- **Runtime is Bun 1.3.14 only.** Keep `packageManager`, workflows, docs, and lockfiles aligned.
- **Linting/formatting** is handled by [Biome](https://biomejs.dev/)
  (`bun run lint` / `bun run format`).
- The generated bot uses a **Bun-native logger** — do not reintroduce Pino, dotenv,
  or similar dependencies.
- Use `flags: MessageFlags.Ephemeral` in discord.js, not `ephemeral: true`.
- Pin GitHub Actions to reviewed full commit SHAs and retain the release-tag comment.
- Never weaken a frozen install, audit, generator variant, package-content, or build-parity gate to
  make a pull request green.
- Commit messages should be concise and descriptive.

Changes to generated behavior must update the relevant tests, `.env.example`, README variant, and
operations/migration guidance. Dependency changes require both manifest and lockfile review.

## Reporting issues

For normal bugs, open an issue at
[Jack5237/Volt-base_v2/issues](https://github.com/Jack5237/Volt-base_v2/issues). Report security
issues privately according to [SECURITY.md](SECURITY.md); never include a token in either channel.
