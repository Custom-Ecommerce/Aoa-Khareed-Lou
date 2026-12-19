# @markaz/platform-kit

Platform rules shared by the apps: access, store context, reserved host names, theme manifest, cache tags and request signing.

The apps compile its source; there is nothing to run on its own. From the repository root:

```bash
pnpm --filter @markaz/platform-kit type-check
pnpm --filter @markaz/platform-kit test
```

The storefront imports subpaths only, so Node-only code stays out of it.
