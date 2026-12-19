# @markaz/db-schemas

The Mongoose models shared by both backends. Indexes are applied with `pnpm ensure:indexes` (dry run by default).

The apps compile its source; there is nothing to run on its own. From the repository root:

```bash
pnpm --filter @markaz/db-schemas type-check
pnpm --filter @markaz/db-schemas test
```
