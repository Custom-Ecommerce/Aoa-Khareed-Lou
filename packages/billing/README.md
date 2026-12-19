# @markaz/billing

Stripe client, webhook handling and commission arithmetic.

The apps compile its source; there is nothing to run on its own. From the repository root:

```bash
pnpm --filter @markaz/billing type-check
pnpm --filter @markaz/billing test
```

Reads `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`.
