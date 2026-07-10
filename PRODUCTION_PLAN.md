# Production readiness

The original production-hardening plan has been implemented in the current working tree. The
authoritative acceptance checklist and evidence are maintained in:

- `_dev/reviews/1/improvements.md` for the originating review criteria and
  `_dev/reviews/2/improvements.md` for the remaining external activation work;
- `README.md` for supported versions and required checks;
- `docs/DEPLOYMENT.md`, `docs/OPERATIONS.md`, and `docs/INCIDENT_RESPONSE.md` for runtime operation;
- `docs/RELEASING.md` and `SECURITY.md` for supply-chain and release gates.

Do not describe Volt-Base as production-ready solely because the starter passes its baseline. A
release candidate must pass `bun run check`, audit/package/tarball verification, an independent
review with no open P0/P1 finding, and the generated application must add domain-specific
authorization, persistence, alerts, capacity testing, and recovery procedures.
