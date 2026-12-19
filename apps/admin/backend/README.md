# Admin backend

The platform API behind the admin console and the admin app: stores, sellers, plans, commission, settings and site content.

Package `@markaz/admin-backend-next`, port 4010.

## Build and test

From the repository root:

```bash
pnpm --filter @markaz/admin-backend-next dev
pnpm --filter @markaz/admin-backend-next build
pnpm --filter @markaz/admin-backend-next type-check
pnpm --filter @markaz/admin-backend-next test
pnpm --filter @markaz/admin-backend-next create-admin
```

## Environment

Names are listed, with a comment each, in [.env.example](.env.example): `MONGODB_URI` and `ADMIN_AUTH_SECRET` are needed to start.

Running it on a throwaway database: see the [root README](../../../README.md).
