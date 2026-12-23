import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { readOrderBody, OrderRequestError } from '@/lib/orders';
import { readMobileBody } from '@/lib/mobile-api';
import { readAccountBody } from '@/lib/account-support';
import { parseArticleBody } from '@/lib/articles';
import { parsePageBody } from '@/lib/pages';
import { parseSupportBody } from '@/lib/support';
import { parseBody } from '@/lib/placeholder';
import { readJsonBody } from '@/lib/storefront/order-request';
import { readContactBody } from '@/lib/storefront/contact-submit';
import { HttpError } from '@/lib/http';
import { StorefrontHttpError } from '@/lib/storefront/errors';

// S13-B2: pins what every JSON body reader of the seller backend answers today (written BEFORE the readers share one
// helper). Status, code, message and field must stay exactly the same: the dashboard, the storefront and the mobile apps
// read them.

const URL = 'http://localhost/api/x';
const req = (body?: string, headers: Record<string, string> = {}): NextRequest =>
  new NextRequest(URL, { method: 'POST', body, headers: { 'content-type': 'application/json', ...headers } });

const strict = z.strictObject({ name: z.string().min(2), inner: z.strictObject({ deep: z.number() }).optional() });

async function caught(run: () => Promise<unknown>): Promise<any> {
  try {
    await run();
  } catch (err) {
    return err;
  }
  assert.fail('expected a throw');
}

// ---------------------------------------------------------------------------------------------------------------------
// readOrderBody (and the three order routes that had their own copy of it)

test('readOrderBody: invalid JSON, an empty body and a schema failure are 400 ORDER_BODY_INVALID naming the first path segment', async () => {
  for (const body of ['{oops', '', undefined]) {
    const err = await caught(() => readOrderBody(req(body), strict));
    assert.ok(err instanceof OrderRequestError);
    assert.equal(err.status, 400);
    assert.equal(err.code, 'ORDER_BODY_INVALID');
    assert.equal(err.message, 'The request body must be a JSON object.');
    assert.deepEqual(err.details, { field: null });
  }
  const short = await caught(() => readOrderBody(req('{"name":"a"}'), strict));
  assert.equal(short.status, 400);
  assert.equal(short.code, 'ORDER_BODY_INVALID');
  assert.match(short.message, /^name: /);
  assert.deepEqual(short.details, { field: 'name' });

  const deep = await caught(() => readOrderBody(req('{"name":"ab","inner":{"deep":"x"}}'), strict));
  assert.deepEqual(deep.details, { field: 'inner' }, 'only the first path segment is named');
  assert.match(deep.message, /^inner: /);

  const extra = await caught(() => readOrderBody(req('{"name":"ab","price":1}'), strict));
  assert.deepEqual(extra.details, { field: null }, 'an unknown key has an empty path: no field');
  assert.doesNotMatch(extra.message, /^[a-z]+: /);

  const notObject = await caught(() => readOrderBody(req('[1]'), strict));
  assert.deepEqual(notObject.details, { field: null });

  assert.deepEqual(await readOrderBody(req('{"name":"ab"}'), strict), { name: 'ab' });
});

// ---------------------------------------------------------------------------------------------------------------------
// readMobileBody

test('readMobileBody: invalid JSON and anything that is not an object are 400 ORDER_BODY_INVALID with field null', async () => {
  for (const body of ['{oops', '', '[1,2]', 'null', '"text"', '12']) {
    const err = await caught(() => readMobileBody(req(body)));
    assert.ok(err instanceof OrderRequestError, body);
    assert.equal(err.status, 400);
    assert.equal(err.code, 'ORDER_BODY_INVALID');
    assert.equal(err.message, 'The request body must be a JSON object.');
    assert.deepEqual(err.details, { field: null });
  }
  assert.deepEqual(await readMobileBody(req('{"a":1}')), { a: 1 });
});

// ---------------------------------------------------------------------------------------------------------------------
// readAccountBody

test('readAccountBody: invalid JSON is 400 ACCOUNT_BODY_INVALID field body; a schema failure names the unknown key or the full path', async () => {
  for (const body of ['{oops', '']) {
    const err = await caught(() => readAccountBody(req(body), strict));
    assert.ok(err instanceof HttpError);
    assert.equal(err.status, 400);
    assert.equal(err.message, 'The request body must be JSON');
    assert.equal(err.errorCode, 'ACCOUNT_BODY_INVALID');
    assert.equal(err.errorField, 'body');
  }
  const extra = await caught(() => readAccountBody(req('{"name":"ab","price":1}'), strict));
  assert.equal(extra.errorField, 'price');
  assert.equal(extra.errorCode, 'ACCOUNT_BODY_INVALID');
  const deep = await caught(() => readAccountBody(req('{"name":"ab","inner":{"deep":"x"}}'), strict));
  assert.equal(deep.errorField, 'inner.deep', 'the full dotted path');
  const top = await caught(() => readAccountBody(req('[1]'), strict));
  assert.equal(top.errorField, 'body', 'no path: field body');
  assert.deepEqual(await readAccountBody(req('{"name":"ab"}'), strict), { name: 'ab' });
});

// ---------------------------------------------------------------------------------------------------------------------
// parseArticleBody / parsePageBody / parseSupportBody

const coded: Array<{ name: string; code: string; fallback: string; read: (r: NextRequest) => Promise<unknown> }> = [
  { name: 'parseArticleBody', code: 'ARTICLE_INVALID', fallback: 'The article is not valid.', read: (r) => parseArticleBody(r, strict) },
  { name: 'parsePageBody', code: 'PAGE_INVALID', fallback: 'The page is not valid.', read: (r) => parsePageBody(r, strict) },
  { name: 'parseSupportBody', code: 'TICKET_INVALID', fallback: 'The request is not valid.', read: (r) => parseSupportBody(r, strict, 'TICKET_INVALID') },
];

for (const reader of coded) {
  test(reader.name + ': invalid JSON is 400 "Body must be JSON" field body; unknown key and first path segment are named', async () => {
    for (const body of ['{oops', '']) {
      const err = await caught(() => reader.read(req(body)));
      assert.ok(err instanceof HttpError);
      assert.equal(err.status, 400);
      assert.equal(err.message, 'Body must be JSON');
      assert.equal(err.errorCode, reader.code);
      assert.equal(err.errorField, 'body');
    }
    const extra = await caught(() => reader.read(req('{"name":"ab","price":1}')));
    assert.equal(extra.status, 400);
    assert.equal(extra.message, 'The field price cannot be set here.');
    assert.equal(extra.errorCode, reader.code);
    assert.equal(extra.errorField, 'price');
    const deep = await caught(() => reader.read(req('{"name":"ab","inner":{"deep":"x"}}')));
    assert.equal(deep.errorField, 'inner', 'only the first path segment');
    const top = await caught(() => reader.read(req('[1]')));
    assert.equal(top.errorField, 'body');
    assert.deepEqual(await reader.read(req('{"name":"ab"}')), { name: 'ab' });
  });
}

// ---------------------------------------------------------------------------------------------------------------------
// parseBody (placeholder routes: a result object, 400 then 422 with every issue)

test('parseBody: invalid JSON is a 400 {error}, a schema failure a 422 with every issue and its dotted path', async () => {
  for (const body of ['{oops', '']) {
    const result = await parseBody(req(body), strict);
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.response.status, 400);
    assert.deepEqual(await result.response.json(), { error: 'Body must be JSON' });
    assert.equal(result.response.headers.get('cache-control'), null);
  }
  const result = await parseBody(req('{"name":"a","inner":{"deep":"x"}}'), strict);
  assert.equal(result.ok, false);
  if (result.ok) return;
  assert.equal(result.response.status, 422);
  const body = (await result.response.json()) as { error: string; issues: Array<{ path: string; message: string }> };
  assert.equal(body.error, 'Invalid request');
  assert.deepEqual(body.issues.map((issue) => issue.path), ['name', 'inner.deep']);
  const ok = await parseBody(req('{"name":"ab"}'), strict);
  assert.deepEqual(ok, { ok: true, data: { name: 'ab' } });
});

// ---------------------------------------------------------------------------------------------------------------------
// readJsonBody (storefront orders: 32 KB cap, content-length checked first)

test('storefront readJsonBody: 32 KB cap (declared or real), invalid JSON 400 INVALID_REQUEST', async () => {
  const big = '"' + 'x'.repeat(32 * 1024) + '"';
  for (const request of [req(big), req('{}', { 'content-length': String(32 * 1024 + 1) })]) {
    const err = await caught(() => readJsonBody(request));
    assert.ok(err instanceof StorefrontHttpError);
    assert.equal(err.status, 400);
    assert.equal(err.code, 'INVALID_REQUEST');
    assert.equal(err.message, 'Request body is too large.');
    assert.deepEqual(err.extra, {});
  }
  // Exactly at the cap is read.
  const atCap = '"' + 'x'.repeat(32 * 1024 - 2) + '"';
  assert.equal(((await readJsonBody(req(atCap))) as string).length, 32 * 1024 - 2);
  for (const body of ['{oops', '']) {
    const err = await caught(() => readJsonBody(req(body)));
    assert.equal(err.status, 400);
    assert.equal(err.code, 'INVALID_REQUEST');
    assert.equal(err.message, 'Request body must be valid JSON.');
  }
  // Not an object is not this reader's business: the schema refuses it.
  assert.deepEqual(await readJsonBody(req('[1]')), [1]);
  assert.equal(await readJsonBody(req('null')), null);
});

// ---------------------------------------------------------------------------------------------------------------------
// readContactBody (contact forms: 16 KB cap on the text only, field message)

test('contact readContactBody: 16 KB cap names the message, invalid JSON is "Body must be JSON.", field is the unknown key or first segment', async () => {
  const big = '{"name":"' + 'x'.repeat(16 * 1024) + '"}';
  const tooBig = await caught(() => readContactBody(req(big), strict));
  assert.ok(tooBig instanceof StorefrontHttpError);
  assert.equal(tooBig.status, 400);
  assert.equal(tooBig.code, 'INVALID_REQUEST');
  assert.equal(tooBig.message, 'The message is too long.');
  assert.deepEqual(tooBig.extra, { field: 'message' });

  const declared = await readContactBody(req('{"name":"ab"}', { 'content-length': String(64 * 1024) }), strict).catch((err: unknown) => err);
  assert.deepEqual(declared, { name: 'ab' }, 'the declared length is not checked, only the text');

  for (const body of ['{oops', '']) {
    const err = await caught(() => readContactBody(req(body), strict));
    assert.equal(err.message, 'Body must be JSON.');
    assert.deepEqual(err.extra, {});
  }
  const extra = await caught(() => readContactBody(req('{"name":"ab","price":1}'), strict));
  assert.deepEqual(extra.extra, { field: 'price' });
  const deep = await caught(() => readContactBody(req('{"name":"ab","inner":{"deep":"x"}}'), strict));
  assert.deepEqual(deep.extra, { field: 'inner' });
  const top = await caught(() => readContactBody(req('[1]'), strict));
  assert.deepEqual(top.extra, {}, 'no path: no field');
});
