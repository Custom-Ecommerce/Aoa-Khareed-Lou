import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readAdminBody } from '@/lib/admin-account';
import { readJson } from '@/lib/admin-site-content-http';
import { AdminHttpError } from '@/lib/admin-auth';

// S13-B2: pins what the admin backend's JSON body readers answer today (written BEFORE they share one helper).

const req = (body?: string): Request => new Request('http://localhost/api/x', { method: 'POST', body, headers: { 'content-type': 'application/json' } });

type Issue = { path: PropertyKey[]; message: string; code?: string; keys?: unknown[] };
/** A schema stand-in: { name } only. It answers the issues zod gives for an unknown key, a nested path and a wrong top value. */
const schema = {
  safeParse(value: unknown): { success: true; data: { name: string } } | { success: false; error: { issues: Issue[] } } {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return { success: false, error: { issues: [{ path: [], message: 'Expected an object' }] } };
    const record = value as Record<string, unknown>;
    const extra = Object.keys(record).filter((key) => key !== 'name' && key !== 'inner');
    if (extra.length > 0) return { success: false, error: { issues: [{ path: [], message: 'Unrecognized key', code: 'unrecognized_keys', keys: extra }] } };
    if (record.inner !== undefined) return { success: false, error: { issues: [{ path: ['inner', 'deep'], message: 'Expected number' }] } };
    if (typeof record.name !== 'string') return { success: false, error: { issues: [{ path: ['name'], message: 'Required' }] } };
    return { success: true, data: { name: record.name } };
  },
};

async function caught(run: () => Promise<unknown>): Promise<any> {
  try {
    await run();
  } catch (err) {
    return err;
  }
  assert.fail('expected a throw');
}

test('readAdminBody: invalid JSON is 400 "Body must be JSON" ACCOUNT_BODY_INVALID field body; then unknown key, full path, or body', async () => {
  for (const body of ['{oops', '']) {
    const err = await caught(() => readAdminBody(req(body), schema));
    assert.ok(err instanceof AdminHttpError);
    assert.equal(err.status, 400);
    assert.equal(err.message, 'Body must be JSON');
    assert.equal(err.code, 'ACCOUNT_BODY_INVALID');
    assert.equal(err.field, 'body');
  }
  const extra = await caught(() => readAdminBody(req('{"name":"a","price":1}'), schema));
  assert.equal(extra.field, 'price');
  assert.equal(extra.message, 'Unrecognized key');
  const deep = await caught(() => readAdminBody(req('{"name":"a","inner":{"deep":"x"}}'), schema));
  assert.equal(deep.field, 'inner.deep');
  const top = await caught(() => readAdminBody(req('[1]'), schema));
  assert.equal(top.field, 'body');
  assert.equal(top.code, 'ACCOUNT_BODY_INVALID');
  assert.deepEqual(await readAdminBody(req('{"name":"a"}'), schema), { name: 'a' });
});

test('site content readJson: invalid JSON is 400 "Body must be JSON" with no code and no field; anything else is returned as it is', async () => {
  for (const body of ['{oops', '']) {
    const err = await caught(() => readJson(req(body)));
    assert.ok(err instanceof AdminHttpError);
    assert.equal(err.status, 400);
    assert.equal(err.message, 'Body must be JSON');
    assert.equal(err.code, undefined);
    assert.equal(err.field, undefined);
  }
  assert.deepEqual(await readJson(req('[1]')), [1]);
  assert.equal(await readJson(req('null')), null);
});
