# @markaz/auth

Passwords, sessions, roles and capabilities, lockout, audit, account tokens, per-request session guard and rate limits.

The apps compile its source; there is nothing to run on its own. From the repository root:

```bash
pnpm --filter @markaz/auth type-check
pnpm --filter @markaz/auth test
```

Server code. Browser code may import only the subpaths without server dependencies (`./seller-capabilities`, `./admin-levels`, `./mobile-version`).
