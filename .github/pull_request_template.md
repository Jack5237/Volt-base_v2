## Summary

Describe the user-visible and generated-project impact.

## Verification

- [ ] `bun install --frozen-lockfile`
- [ ] `bun run check`
- [ ] `bun run audit`
- [ ] `bun run package:verify`
- [ ] Documentation and `.env.example` match changed behavior
- [ ] Migration, security, deployment, and rollback impact is documented or not applicable

## Supply-chain review

- [ ] Manifest and lockfile changes are intentional
- [ ] New GitHub Actions are pinned to reviewed commit SHAs
- [ ] No credentials, generated `.env`, build cache, or test secret is included
