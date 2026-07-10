# Upgrading generated projects

Generated projects are copies, not linked installations. Read each Volt-Base changelog entry and
apply changes through a normal reviewed migration; never overwrite local bot code with a new
template tree.

1. Commit or stash local work and create a migration branch.
2. Generate the old and new Volt-Base versions with the same language/features into temporary
   directories.
3. Compare manifests, lockfiles, configuration examples, runtime contracts, tests, and CI.
4. Port changes in small commits, preserving application modules and secrets.
5. Run `bun install`, review `bun.lock`, then run typecheck/lint/tests and an offline boot smoke test.
6. Deploy commands to a development guild, stage the runtime, verify probes/metrics, and roll out.

Major-version notes must identify removed options, configuration changes, command-schema impact,
data/state migrations, deprecation windows, and rollback limitations. Security releases may shorten
the normal deprecation window; the advisory and changelog will say so.
