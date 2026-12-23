import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pageOf } from '@/lib/support';
import { parseIntParam } from '@/lib/http';

// S13-B2: pins the support list's page/limit reading before it uses parseIntParam: whole numbers, clamped, and a blank
// or bad value falls back to the default (never a 400).

const of = (query: string, ...rest: [number?, number?]) => pageOf(new URLSearchParams(query), ...rest);

test('pageOf: defaults, clamps and fallbacks', () => {
  assert.deepEqual(of(''), { page: 1, limit: 20 });
  assert.deepEqual(of('page=3&limit=10'), { page: 3, limit: 10 });
  assert.deepEqual(of('page=0&limit=0'), { page: 1, limit: 1 });
  assert.deepEqual(of('page=-4&limit=-1'), { page: 1, limit: 1 });
  assert.deepEqual(of('page=99999&limit=500'), { page: 10000, limit: 50 });
  assert.deepEqual(of('page=abc&limit=x'), { page: 1, limit: 20 });
  assert.deepEqual(of('page=&limit='), { page: 1, limit: 20 });
  assert.deepEqual(of('page=%20&limit=%20'), { page: 1, limit: 20 });
  assert.deepEqual(of('page=2.9&limit=7.5'), { page: 2, limit: 7 });
  assert.deepEqual(of('page=%205&limit=12abc'), { page: 5, limit: 12 });
  assert.deepEqual(of('limit=80', 30, 100), { page: 1, limit: 80 });
  assert.deepEqual(of('', 30, 100), { page: 1, limit: 30 });
});

test('parseIntParam gives the same answers for the same bounds', () => {
  for (const raw of [null, '', ' ', 'abc', '0', '-4', '3', '2.9', ' 5', '12abc', '99999']) {
    const params = new URLSearchParams(raw === null ? '' : 'page=' + encodeURIComponent(raw));
    assert.equal(of(params.toString()).page, parseIntParam(params.get('page'), 1, 1, 10000), String(raw));
  }
});
