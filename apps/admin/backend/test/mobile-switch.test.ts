import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { NextRequest } from 'next/server';

// Sprint 15 phase 11 (CO-195): the MOBILE_API_ENABLED switch. EVERY route file under app/api/admin/mobile is read from disk, so a new route without the guard fails here.
// Off (the default) each method answers 404; on, the handler runs and refuses the empty, unsigned request in its own way. No database.

const DIR = join(process.cwd(), 'src', 'app', 'api', 'admin', 'mobile');
const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;

function routeDirs(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) return routeDirs(join(dir, entry.name));
    return entry.name === 'route.ts' ? [dir] : [];
  });
}

type Handler = (request: NextRequest, context: unknown) => Promise<Response>;
const handlers: Array<{ key: string; method: string; path: string; run: Handler }> = [];
let files = 0;
const saved = { flag: process.env.MOBILE_API_ENABLED, secret: process.env.ADMIN_AUTH_SECRET };

before(async () => {
  process.env.ADMIN_AUTH_SECRET = 'switch-test-value-that-signs-nothing-0123456789';
  const paths = routeDirs(DIR).map((dir) => relative(DIR, dir).split(sep).join('/'));
  files = paths.length;
  for (const path of paths) {
    const route = (await import('../src/app/api/admin/mobile/' + path + '/route')) as Record<string, unknown>;
    for (const method of METHODS) {
      if (typeof route[method] === 'function') handlers.push({ key: path + ' ' + method, method, path, run: route[method] as Handler });
    }
  }
});

after(() => {
  if (saved.flag === undefined) delete process.env.MOBILE_API_ENABLED;
  else process.env.MOBILE_API_ENABLED = saved.flag;
  if (saved.secret === undefined) delete process.env.ADMIN_AUTH_SECRET;
  else process.env.ADMIN_AUTH_SECRET = saved.secret;
});

const call = (handler: (typeof handlers)[number]) =>
  handler.run(new NextRequest('http://localhost/api/admin/mobile/' + handler.path, { method: handler.method }), {
    params: Promise.resolve({ id: '65a000000000000000000001', key: 'k' }),
  });

test('the switch test finds every mobile route file and at least one handler in each', () => {
  assert.ok(files >= 7, String(files));
  assert.ok(handlers.length >= files, String(handlers.length));
});

test('off (unset, or anything but "true"): every mobile method answers 404 Not found', async () => {
  for (const value of [undefined, '', 'false', '0', '1', 'TRUE', 'yes']) {
    if (value === undefined) delete process.env.MOBILE_API_ENABLED;
    else process.env.MOBILE_API_ENABLED = value;
    for (const handler of handlers) {
      const res = await call(handler);
      assert.equal(res.status, 404, handler.key + ' with ' + String(value));
      assert.deepEqual(await res.json(), { errors: [{ message: 'Not found' }] }, handler.key);
    }
  }
});

test('on ("true"): every mobile method runs and refuses the empty, unsigned request itself', async () => {
  process.env.MOBILE_API_ENABLED = 'true';
  for (const handler of handlers) {
    const res = await call(handler);
    assert.ok([400, 401].includes(res.status), handler.key + ' answered ' + res.status);
  }
});
