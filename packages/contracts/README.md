# @markaz/contracts

Zod schemas and types for requests and responses, money rules, theme settings and the platform's brand name (`src/brand.ts`).

The apps compile its source; there is nothing to run on its own. From the repository root:

```bash
pnpm --filter @markaz/contracts type-check
pnpm --filter @markaz/contracts test
pnpm --filter @markaz/contracts build:store-fonts
```

`build:store-fonts` regenerates the store font files; run it only when a font changes.
