# @markaz/sync-core

The outbox and dispatcher that carry changes between the admin and seller sides.

The apps compile its source; there is nothing to run on its own. From the repository root:

```bash
pnpm --filter @markaz/sync-core type-check
pnpm --filter @markaz/sync-core test
```

The sender reads `SELLER_BACKEND_API_URL`, `SYNC_KEY_ID_CURRENT` and `SYNC_SECRET_CURRENT`.
