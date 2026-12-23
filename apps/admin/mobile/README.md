# Admin app

The Android app for platform admins (password and authenticator code), built with Expo and React Native. Shared code is in `packages/mobile-kit`; the API is in [docs/api/mobile-api-v1.md](../../../docs/api/mobile-api-v1.md). The backend must have `MOBILE_API_ENABLED=true`. Phone setup and release steps: [SETUP.md](../../../SETUP.md), section 14.

Package `@markaz/admin-mobile`.

## Build and test

From the repository root:

```bash
pnpm --filter @markaz/admin-mobile start
pnpm --filter @markaz/admin-mobile type-check
pnpm --filter @markaz/admin-mobile lint
pnpm --filter @markaz/admin-mobile test
pnpm --filter @markaz/admin-mobile export:android
```

## Environment

Names are listed, with a comment each, in [.env.example](.env.example): `EXPO_PUBLIC_ADMIN_API_URL`.

Running it on a throwaway database: see the [root README](../../../README.md).
