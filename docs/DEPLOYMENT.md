# Production deployment and rollback

## Preconditions

- Linux host, Bun 1.3.14, non-root service account, committed `bun.lock`, and a passing `bun run check`.
- Discord token supplied by a secret store or root-owned environment file, never baked into source.
- `NODE_ENV=production`, `LOG_FORMAT=json`, explicit resource/alert thresholds, and outbound HTTPS.
- Message Content enabled only when the generated prefix-command feature is present.

Install with `bun install --frozen-lockfile`. Deploy slash commands separately with `bun run deploy`;
use a development guild first, then perform an intentional global deployment.

## systemd reference

Create a dedicated `voltbot` user and place the release under `/opt/volt-bot/current`. Store secrets
in `/etc/volt-bot.env` owned by root with mode `0600`.

```ini
[Unit]
Description=Volt-Base Discord bot
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=voltbot
Group=voltbot
WorkingDirectory=/opt/volt-bot/current
EnvironmentFile=/etc/volt-bot.env
ExecStart=/usr/local/bin/bun run start
Restart=on-failure
RestartSec=5s
TimeoutStartSec=45s
TimeoutStopSec=15s
KillSignal=SIGTERM
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/var/lib/volt-bot
LimitNOFILE=4096
MemoryMax=512M
CPUQuota=100%

[Install]
WantedBy=multi-user.target
```

Adjust limits using measured traffic. Route stdout/stderr to journald or a JSON log collector. The
operations listener is disabled by default; set `HEALTH_PORT` (e.g. bind `127.0.0.1:3000`) to enable
it, and expose it only through a restricted monitoring path. Probe `/live` for liveness and `/ready`
for startup/readiness. Keep the supervisor stop window greater than `SHUTDOWN_TIMEOUT_MS`.

## Rollout

1. Build an immutable release from a reviewed commit and verify the locked install and full check.
2. Deploy backward-compatible command definitions. Avoid removing fields used by the old runtime.
3. Switch the `current` symlink, restart, and wait for `/ready` to return 200.
4. Confirm Discord connectivity, command success/failure rates, reconnects, rate limits, and logs.
5. Apply breaking command removals only after the compatible runtime is healthy.

There is no zero-downtime guarantee in the single-process starter. Use one active process unless a
distributed cooldown implementation and Discord sharding plan have been tested.

## Rollback

1. Stop rollout and preserve logs/metrics.
2. Point `current` to the last verified release and restart it.
3. Wait for `/ready`; validate a safe command in the development guild.
4. If command schemas changed incompatibly, deploy the previous command set from that same release.
5. Record timeline, affected versions, and follow-up tests. Never restore a known-vulnerable release
   without an explicit, time-bounded security exception.
