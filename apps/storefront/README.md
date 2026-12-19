# Storefront

The marketing website and every seller's store (chosen by host name). It reads data only through the seller backend.

Package `@markaz/storefront`, port 3000.

## Build and test

From the repository root:

```bash
pnpm --filter @markaz/storefront dev
pnpm --filter @markaz/storefront build
pnpm --filter @markaz/storefront lint
pnpm --filter @markaz/storefront type-check
pnpm --filter @markaz/storefront check:flat
pnpm --filter @markaz/storefront check:classes
pnpm --filter @markaz/storefront check:contrast
pnpm --filter @markaz/storefront check:tokens
```

The app has no test script of its own; its wiring is tested by `@markaz/storefront-data` and the backend tests. A build reads from a running seller backend unless `STOREFRONT_REMOTE_MODE=stub`.

## Environment

Names are listed, with a comment each, in [.env.example](.env.example): mainly `SELLER_BACKEND_API_URL`, `STOREFRONT_DATA_SOURCE` and `ROOT_DOMAIN`.

Running it on a throwaway database: see the [root README](../../README.md).
