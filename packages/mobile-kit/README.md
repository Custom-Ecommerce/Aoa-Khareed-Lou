# @markaz/mobile-kit

What the two Android apps share: API client, session, cache, offline queue and UI parts.

The apps compile its source; there is nothing to run on its own. From the repository root:

```bash
pnpm --filter @markaz/mobile-kit type-check
pnpm --filter @markaz/mobile-kit lint
pnpm --filter @markaz/mobile-kit test
```

Tests use Jest.
