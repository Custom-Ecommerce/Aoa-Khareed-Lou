# @markaz/notifications

E-mail providers (log, Resend, SMTP), English and Urdu templates, the outbox, push to the apps and WhatsApp links.

The apps compile its source; there is nothing to run on its own. From the repository root:

```bash
pnpm --filter @markaz/notifications type-check
pnpm --filter @markaz/notifications test
```

The provider is chosen by `EMAIL_PROVIDER` in the app that sends.
