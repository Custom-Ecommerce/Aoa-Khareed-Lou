import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { isSessionChanged } from '@markaz/web-query/session-check';
import { proxyGet } from '../lib/proxy';

// S12-B3: every dashboard answer says who it was made for, so the browser can throw away a cache filled under another account or role.
const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const user = { id: 'u1', stores: ['s1'], storeAccess: [{ id: 's1', role: 'owner' }, { id: 's2', role: 'support' }] };

function stub(upstreamStatus: number): void {
  globalThis.fetch = (async (url: string | URL | Request) => {
    const isMe = String(url).endsWith('/api/users/me');
    return new Response(JSON.stringify(isMe ? { user } : { error: 'no' }), {
      status: isMe ? 200 : upstreamStatus,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;
}

const ask = (storeId: string) =>
  proxyGet(new NextRequest('http://seller.local/api/dashboard/orders', { headers: { cookie: 'markaz-session=tok', 'x-store-id': storeId } }), '/api/orders');

test('an answer names the user and their role in the store asked about, on success and on refusal', async () => {
  stub(200);
  assert.equal((await ask('s1')).headers.get('x-mz-session'), 'u1:owner');
  assert.equal((await ask('s2')).headers.get('x-mz-session'), 'u1:support');
  stub(403);
  assert.equal((await ask('s2')).headers.get('x-mz-session'), 'u1:support');
});

test('a store the user no longer belongs to says so', async () => {
  stub(200);
  const res = await ask('s3');
  assert.equal(res.status, 403);
  assert.equal(res.headers.get('x-mz-session'), 'u1:none');
});

test('the browser sees a change of account or role, and only that', () => {
  assert.equal(isSessionChanged('u1:owner', 'u1', 'owner'), false);
  assert.equal(isSessionChanged(null, 'u1', 'owner'), false);
  assert.equal(isSessionChanged('u1:support', 'u1', 'manager'), true);
  assert.equal(isSessionChanged('u2:owner', 'u1', 'owner'), true);
  assert.equal(isSessionChanged('u1:none', 'u1', 'manager'), true);
});
