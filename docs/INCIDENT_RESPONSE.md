# Incident response

The repository owner is incident commander until explicitly transferred. The on-call operator owns
containment; the code owner owns remediation; the security owner coordinates private disclosure.
Projects generated from Volt-Base must replace these roles with real names and contacts.

| Severity | Example | First response |
| --- | --- | --- |
| SEV-1 | Leaked token, malicious release, widespread unauthorized actions | Page immediately; contain and rotate. |
| SEV-2 | Bot unavailable, reconnect storm, severe rate limiting, failed global command rollout | Respond within 30 minutes. |
| SEV-3 | Degraded command or isolated guild impact | Respond within one business day. |

For every incident: declare severity/channel, preserve timestamps/logs/metrics, stop unsafe changes,
name an incident commander, record decisions, communicate status without secrets, verify recovery,
and schedule a blameless follow-up with owned actions.

## Leaked Discord token

1. Revoke/reset the token in the Discord Developer Portal immediately.
2. Stop all bot instances, CI jobs, and deploy jobs using the old token.
3. Replace the secret in the authoritative store and restart one verified instance.
4. Search Git history, artifacts, logs, caches, shell history, and third-party systems; remove public
   exposure without rewriting shared history until responders coordinate it.
5. Review Discord audit logs and bot activity, then notify affected users if warranted.

## Discord outage, 429s, or reconnect loop

Confirm Discord status and local network health. Stop command deployments and restart loops. Honor
retry-after responses, lower concurrency, and monitor readiness/reconnect metrics. If behavior began
with a release, follow rollback. Do not rotate a valid token simply because Discord is unavailable.

## Invalid intents

Compare generated feature set to requested intents. Slash-only output should request only `Guilds`;
prefix output adds `GuildMessages` and Message Content. Enable privileged Message Content only when
needed and approved. Roll back a release that introduced an unnecessary privileged intent.

## Failed command deployment

Retain deploy error and target (guild/global) without tokens. Validate IDs and permissions, retry in
a development guild, and avoid repeated global writes. If clients and schemas are incompatible,
deploy the last known-good command set from the matching release.

## Dependency advisory or compromised release

Pause publication, identify affected lockfile paths and generated releases, run the Security
workflow, and apply the SLA in `SECURITY.md`. Yank/deprecate a bad npm release when appropriate;
publish a new SemVer patch rather than mutating an existing artifact. Notify generated-project
maintainers that they must update their independent copies.

## Rollback

Use [the deployment rollback](DEPLOYMENT.md#rollback). Recovery requires `/ready` 200 and a safe
Discord command check; process uptime alone is insufficient.
