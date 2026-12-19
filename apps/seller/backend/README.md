# Seller backend

The API behind the seller portal, the storefront and the seller app. It owns the seller data, orders, billing and notifications.

Package `@markaz/seller-backend`, port 4001.

## Build and test

From the repository root:

```bash
pnpm --filter @markaz/seller-backend dev
pnpm --filter @markaz/seller-backend build
pnpm --filter @markaz/seller-backend lint
pnpm --filter @markaz/seller-backend type-check
pnpm --filter @markaz/seller-backend test
```

## Environment

Names are listed, with a comment each, in [.env.example](.env.example): `SELLER_MONGODB_URI` and `SELLER_AUTH_SECRET` are needed to start.

Running it on a throwaway database: see the [root README](../../../README.md).
