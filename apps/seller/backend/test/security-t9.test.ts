import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { NextRequest } from 'next/server';
import { authenticate } from '../src/lib/auth';
import { signSession } from '@/lib/services';
import { SELLER_AUDIENCE } from '@/lib/accounts';

// Sprint 16 T9: security sweep.
const SECRET = 'x'.repeat(40);

async function answer(method: string, headers: Record<string, string>): Promise<number> {
  process.env.SELLER_AUTH_SECRET = SECRET;
  const token = await signSession({ sub: '65a000000000000000000001', role: 'nobody' }, SECRET, SELLER_AUDIENCE);
  const auth: Record<string, string> = headers.bearer ? { authorization: 'JWT ' + token } : { cookie: 'markaz-session=' + token };
  const { bearer: _bearer, ...rest } = headers;
  const request = new NextRequest('http://localhost:4001/api/stores', { method, headers: { host: 'localhost:4001', ...auth, ...rest } });
  // The role is not a real one, so a request that passes the origin check ends in 401 without a database.
  return authenticate(request).then(() => 200, (err: { status?: number }) => err.status ?? 500);
}

test('BUG-S16-070: a session cookie is not enough for a write that comes from another origin; a header session is not touched', async () => {
  const foreign = { origin: 'http://some-store.localhost:3000', 'sec-fetch-site': 'same-site' };
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) assert.equal(await answer(method, foreign), 403, method);
  assert.equal(await answer('POST', { origin: 'http://localhost:4001', 'sec-fetch-site': 'same-origin' }), 401);
  assert.equal(await answer('GET', foreign), 401);
  assert.equal(await answer('POST', { ...foreign, bearer: '1' }), 401);
});

type Rules = { source: string; headers: { key: string; value: string }[] }[];
async function headersOf(app: string): Promise<{ powered: unknown; all: Map<string, string> }> {
  const file = path.resolve(process.cwd(), '../..', app, 'next.config.mjs');
  const config = (await import(pathToFileURL(file).href)).default as { poweredByHeader?: boolean; headers?: () => Promise<Rules> };
  const rules = config.headers ? await config.headers() : [];
  return { powered: config.poweredByHeader, all: new Map((rules.find((rule) => rule.source === '/:path*')?.headers ?? []).map((h) => [h.key, h.value])) };
}

test('BUG-S16-071: the seller backend and the storefront send the security headers', async () => {
  for (const app of ['seller/backend', 'storefront']) {
    const { powered, all } = await headersOf(app);
    assert.equal(powered, false, app);
    assert.equal(all.get('X-Content-Type-Options'), 'nosniff', app);
    assert.match(all.get('X-Frame-Options') ?? '', /^(DENY|SAMEORIGIN)$/, app);
    assert.match(all.get('Content-Security-Policy') ?? '', /frame-ancestors '(none|self)'/, app);
    assert.match(all.get('Strict-Transport-Security') ?? '', /^max-age=63072000/, app);
    assert.ok(all.get('Referrer-Policy'), app);
  }
  // A store can live on the seller's own domain: the platform may not decide about the other hosts under that domain.
  assert.doesNotMatch((await headersOf('storefront')).all.get('Strict-Transport-Security') ?? '', /includeSubDomains/);
});

test('BUG-S16-072: the image store is told to take pictures only, so an SVG or a PDF with a picture label is refused there', async () => {
  const { signParams, uploadImage } = await import('../src/lib/cloudinary');
  const names = ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'] as const;
  const before = names.map((name) => process.env[name]);
  for (const name of names) process.env[name] = 'local-test';
  const realFetch = globalThis.fetch;
  let sent = new FormData();
  globalThis.fetch = (async (_url: unknown, init: { body: FormData }) => {
    sent = init.body;
    return new Response(JSON.stringify({ error: { message: 'Image file format svg not allowed' } }), { status: 400 });
  }) as unknown as typeof fetch;
  try {
    await assert.rejects(uploadImage(new Blob(['<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'], { type: 'image/png' })), /could not be read as a picture/);
  } finally {
    globalThis.fetch = realFetch;
    names.forEach((name, i) => {
      if (before[i] === undefined) delete process.env[name];
      else process.env[name] = before[i];
    });
  }
  const get = (name: string) => String(sent.get(name));
  assert.equal(get('allowed_formats'), 'jpg,png,webp,gif');
  assert.equal(get('signature'), signParams({ allowed_formats: get('allowed_formats'), folder: get('folder'), timestamp: get('timestamp') }, 'local-test'), 'the rule is part of the signature');
});

test('BUG-S16-073: a null byte in a search text is matched as a character, because Mongo refuses it inside a pattern (every search box answered 500)', async () => {
  const { escapeRegex } = await import('../src/lib/storefront/product-query');
  const { escapeRegex: escapeCustomer } = await import('../src/lib/customers');
  for (const escape of [escapeRegex, escapeCustomer]) {
    const text = 'a\u0000b(.*)';
    assert.equal(escape(text).includes('\u0000'), false);
    assert.equal(new RegExp('^' + escape(text) + '$').test(text), true);
  }
  // One copy only, so a rule added there holds for every search.
  for (const file of ['src/lib/where.ts', 'src/lib/customers.ts', 'src/app/api/storeArticles/route.ts']) {
    assert.doesNotMatch(readFileSync(path.join(process.cwd(), file), 'utf8'), /const escapeRegex =|function escapeRegex/, file);
  }
});
