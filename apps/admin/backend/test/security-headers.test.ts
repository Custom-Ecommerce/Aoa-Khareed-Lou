import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

test('BUG-S16-075: the admin backend sends the same security headers as the seller backend, the content policy too', async () => {
  const file = path.resolve(process.cwd(), 'next.config.mjs');
  const config = (await import(pathToFileURL(file).href)).default as { poweredByHeader?: boolean; headers: () => Promise<{ source: string; headers: { key: string; value: string }[] }[]> };
  const all = new Map((await config.headers()).find((rule) => rule.source === '/:path*')?.headers.map((header) => [header.key, header.value]));
  assert.equal(config.poweredByHeader, false);
  assert.match(all.get('Content-Security-Policy') ?? '', /frame-ancestors 'none'/);
  assert.match(all.get('X-Robots-Tag') ?? '', /noindex/);
  for (const name of ['X-Content-Type-Options', 'X-Frame-Options', 'Referrer-Policy', 'Strict-Transport-Security']) assert.ok(all.get(name), name);
});
