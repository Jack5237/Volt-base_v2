# Operations and troubleshooting

## Probe contract

The optional Bun operations server binds `HEALTH_HOST`/`HEALTH_PORT`; port `0` disables it.

| Route | Healthy response | Meaning |
| --- | --- | --- |
| `/live` | HTTP 200 JSON | The process and HTTP loop are alive. |
| `/ready` | HTTP 200 JSON | Modules loaded, work accepted, and Discord client ready. Otherwise 503. |
| `/metrics` | HTTP 200 Prometheus text | Bounded operational gauges/counters. |

The operations server is **opt-in**: it is disabled unless `HEALTH_PORT` is set to a non-zero port.
Readiness must be removed before shutdown. Alert on sustained `volt_ready 0`, reconnect growth,
command/component failure ratio, loader failures, event-loop/process saturation, and absence of
scrapes. Current exported metrics include readiness, uptime, local cooldown cardinality, command and
component totals/failures, cooldown denials, loader failures, Discord reconnects, and REST rate
limits. They are label-free counters and gauges — never raw user/guild/command/component IDs.

## Routine checks

Set `HEALTH_PORT` (e.g. `3000`) to enable the endpoints below.

```bash
curl --fail http://127.0.0.1:3000/live
curl --fail http://127.0.0.1:3000/ready
curl --fail http://127.0.0.1:3000/metrics
journalctl -u volt-bot --since "15 minutes ago"
```

Use `LOG_FORMAT=json`. Logs redact token/authorization/cookie/secret fields and include service,
version, environment, operation context, duration, and error cause where available. Correlation IDs
are for logs, not unbounded metric labels.

## Troubleshooting

- **Invalid token/login:** verify secret injection and rotate rather than printing the token. Confirm
  the Bot token, not client secret, was supplied.
- **Invalid client/guild ID:** Discord snowflakes are 17–20 digits. `CLIENT_ID` is required for
  deploy; `GUILD_ID` is optional unless `AUTO_DEPLOY=true`.
- **Missing commands:** deploy to a development guild first. Global propagation is delayed. Check
  application ID, integration scope, deploy logs, and Discord status.
- **Invalid intents/disconnect:** generated slash-only bots need `Guilds`. Prefix bots additionally
  need `GuildMessages` and privileged Message Content enabled in the Developer Portal.
- **429/rate limits:** stop automated deploy loops, retain retry-after context, and reduce request
  concurrency. Do not restart repeatedly as a rate-limit workaround.
- **Reconnect loop:** check Discord status, network/DNS/TLS, invalid intents, token state, and
  `volt_discord_reconnects_total`; roll back the most recent runtime change if correlated.
- **CI frozen-lock failure:** run Bun 1.3.14 `bun install`, review/commit manifest and `bun.lock`, then
  reproduce with `bun install --frozen-lockfile`.
- **Loader failure:** startup is intentionally strict. Fix the first malformed/duplicate/throwing
  module; the loader does not publish partial registry state.

Escalate using [incident response](INCIDENT_RESPONSE.md) when user impact, credential exposure, data
loss, or repeated restart/rate-limit behavior is present.
