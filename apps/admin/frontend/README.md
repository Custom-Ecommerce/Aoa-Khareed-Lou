# Admin frontend

The operator console for the AoaKhareedLou platform. A standalone Next.js app: it imports no backend code and reaches the
admin backend only through its HTTP API, over the same-origin routes in app/api.

## Run

    pnpm --filter @markaz/admin-frontend dev          (port 4020)

Set ADMIN_BACKEND_API_URL (see .env.example). Create the first operator with the create-admin script of the admin backend
(pnpm --filter @markaz/admin-backend-next create-admin).

## Theming

Colours, radius, shadows and fonts are the shared platform tokens in packages/design-tokens (app/globals.css imports css/portal.css). Do not add
colour values here. Components use semantic utilities (bg-primary, text-muted-foreground).

Checks that keep it that way:

- test/token-rules.test.ts fails on a colour literal (hex, rgb, oklch, a Tailwind palette class, bg-white and similar) outside app/globals.css.
- test/contrast.test.ts fails if the console declares its own colour block instead of the shared tokens. Contrast itself is checked by pnpm check:contrast.

## What is in it

The menu is components/dashboard/nav-config.ts: operations (stores, products, reviews, orders, sellers, support, contact, site content), commerce
(subscriptions, commission, referrals) and platform (sync, audit log, settings).
