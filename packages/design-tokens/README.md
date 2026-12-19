# @markaz/design-tokens

The platform's accents, font pairings, motion and website themes, as CSS and TypeScript.

The apps compile its source; there is nothing to run on its own. From the repository root:

```bash
pnpm --filter @markaz/design-tokens type-check
pnpm --filter @markaz/design-tokens test
pnpm --filter @markaz/design-tokens check:contrast
pnpm --filter @markaz/design-tokens build:tokens
pnpm --filter @markaz/design-tokens build:fonts
```

Edit `themes/` or `src/`, then rebuild. Do not edit generated files.
