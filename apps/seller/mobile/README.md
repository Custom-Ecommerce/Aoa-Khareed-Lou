# Seller app

The Android app for sellers (works partly offline), built with Expo and React Native. Shared code is in `packages/mobile-kit`; the API is in [docs/api/mobile-api-v1.md](../../../docs/api/mobile-api-v1.md). The backend must have `MOBILE_API_ENABLED=true`. Phone setup and release steps: [SETUP.md](../../../SETUP.md), section 14.

Package `@markaz/seller-mobile`.

## Build and test

From the repository root:

```bash
pnpm --filter @markaz/seller-mobile start
pnpm --filter @markaz/seller-mobile type-check
pnpm --filter @markaz/seller-mobile lint
pnpm --filter @markaz/seller-mobile test
pnpm --filter @markaz/seller-mobile export:android
```

## Environment

Names are listed, with a comment each, in [.env.example](.env.example): `EXPO_PUBLIC_API_URL`, `EXPO_PUBLIC_SELLER_PORTAL_URL`.

Running it on a throwaway database: see the [root README](../../../README.md).
