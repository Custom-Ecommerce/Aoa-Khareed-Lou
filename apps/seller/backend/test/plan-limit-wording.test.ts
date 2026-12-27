import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { planLimitNoun } from '../src/lib/plan';

// BUG-S16-004 (Sprint 16 T3, test 3.10): a Free seller trying a second store read "Your Free plan allows 1 stores and you have 1", and the stores page said
// "You are using all 1 store your plan allows".

test('BUG-S16-004: the refusal names one thing in the singular and several in the plural', () => {
  assert.equal(planLimitNoun('stores', 1), 'store');
  assert.equal(planLimitNoun('stores', 3), 'stores');
  assert.equal(planLimitNoun('products', 1), 'product');
  assert.equal(planLimitNoun('products', 10), 'products');
  assert.equal(planLimitNoun('apiKeys', 1), 'API key');
  assert.equal(planLimitNoun('apiKeys', 3), 'API keys');
  assert.equal(planLimitNoun('cashierSeats', 1), 'cashier seat');
  assert.equal(planLimitNoun('staffSeats', 0), 'staff seats');
});

test('BUG-S16-004: the stores page does not say "all 1 store"', () => {
  const page = readFileSync(join(process.cwd(), '..', 'frontend', 'app', '(dashboard)', 'stores', 'page.tsx'), 'utf8');
  assert.doesNotMatch(page, /You are using all \{limits\.max\} store\{/);
  assert.match(page, /limits\.max === 1 \? "the only store your plan allows"/);
});
