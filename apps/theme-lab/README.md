# Theme Lab

Where store themes are designed and tested on seeded fake data. Local only, never deployed; no database, secrets or network, and no `.env`.

Package `@markaz/theme-lab`, port 3100. Open http://localhost:3100/lab.

```bash
pnpm --filter @markaz/theme-lab dev
pnpm --filter @markaz/theme-lab type-check
pnpm --filter @markaz/theme-lab test
pnpm --filter @markaz/theme-lab screenshots
```

`screenshots` needs the lab running and Playwright's browser installed. More: [SETUP.md](../../docs/setup/SETUP.md), section "Theme Lab".
