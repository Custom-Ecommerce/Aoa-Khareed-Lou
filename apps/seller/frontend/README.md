# Seller portal

The seller's dashboard and point of sale. It calls the seller backend through its own server routes (`app/api`).

Package `@markaz/seller-portal`, port 3002.

## Build and test

From the repository root:

```bash
pnpm --filter @markaz/seller-portal dev
pnpm --filter @markaz/seller-portal build
pnpm --filter @markaz/seller-portal lint
pnpm --filter @markaz/seller-portal type-check
pnpm --filter @markaz/seller-portal test
```

## Environment

Names are listed, with a comment each, in [.env.example](.env.example): mainly `SELLER_BACKEND_API_URL`.

Running it on a throwaway database: see the [root README](../../../README.md).
