import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as contractsNs from '@markaz/contracts';
import { unwrapCjs } from '@/lib/cjs';
// @ts-expect-error a plain .mjs script module without type declarations
import * as seedNs from '../../../../scripts/test/lib/sprint16-seed-plan.mjs';
// @ts-expect-error a plain .mjs script module without type declarations
import * as planNs from '../../../../scripts/lib/example-stores-plan.mjs';

// Sprint 16 (EP-41) test seed (scripts/test/seed-sprint16.mjs): the pure plan, checked without a database. The guard, the sizes the testing
// checklist asks for, unique slugs and SKUs, and only @example.test addresses.

const { productCreateRequestSchema } = unwrapCjs(contractsNs) as typeof contractsNs;
const seed = (seedNs as any).default ?? seedNs;
const plan = (planNs as any).default ?? planNs;
const { ADMINS, BLOCKED_PHONE, SELLERS, STORE_PLAN, TEAM, expandProducts, orderKey, seedTarget, shopperEmail, storeSpec } = seed;

test('the seed refuses anything but a local throwaway database', () => {
  assert.equal(seedTarget('mongodb://127.0.0.1:27017/markaz_throwaway_v1').ok, true);
  for (const uri of ['', 'mongodb://127.0.0.1:27017/markaz', 'mongodb+srv://x.mongodb.net/markaz_throwaway', 'mongodb://a.mongodb.net:27017/throwaway']) {
    assert.equal(seedTarget(uri).ok, false, uri);
  }
});

test('two sellers (Growth and Free), four team roles, one admin per level, every address on example.test', () => {
  assert.deepEqual(SELLERS.map((s: any) => s.plan), ['growth', 'free']);
  assert.deepEqual(TEAM.map((t: any) => t.role), ['manager', 'staff', 'support', 'cashier']);
  assert.deepEqual(ADMINS.map((a: any) => a.level), ['owner', 'finance', 'operations', 'customer_support']);
  for (const row of [...SELLERS, ...TEAM, ...ADMINS]) assert.match(row.email, /^[a-z0-9.-]+@example\.test$/);
  assert.match(shopperEmail('Ayesha Siddiqui'), /^ayesha\.siddiqui\.shopper@example\.test$/);
  assert.match(BLOCKED_PHONE, /^03\d{9}$/);
});

test('seller A has three stores of 30+ products, seller B one store at the Free limit of 10; 20+ orders each', () => {
  assert.equal(STORE_PLAN.filter((s: any) => s.seller === 'A').length, 3);
  assert.equal(STORE_PLAN.filter((s: any) => s.seller === 'B').length, 1);
  for (const row of STORE_PLAN) {
    const spec = storeSpec(row);
    assert.equal(spec.products.length, row.products);
    assert.ok(row.seller === 'B' ? row.products === 10 : row.products >= 30, row.id);
    assert.ok(row.orders >= 20, row.id);
    assert.match(spec.profile.contactEmail, /@example\.test$/);
    if (row.seller === 'B') assert.equal(spec.pos, undefined);
  }
});

test('expanded products keep unique slugs and SKUs and still pass the product create contract', () => {
  for (const row of STORE_PLAN) {
    const spec = storeSpec(row);
    const slugs = spec.products.map((p: any) => p.slug);
    assert.equal(new Set(slugs).size, slugs.length, row.id + ' slugs');
    const skus = spec.products.flatMap((p: any) => plan.variantsOf(p).map((v: any) => v.sku)).filter(Boolean);
    assert.equal(new Set(skus).size, skus.length, row.id + ' skus');
    const ids = new Map<string, string>();
    const mediaId = (key: string) => ids.get(key) ?? (ids.set(key, (ids.size + 1).toString(16).padStart(24, '0')), ids.get(key)!);
    for (const product of spec.products) {
      const body = plan.productRequest(product, { categoryId: 'a'.repeat(24), mediaId });
      const parsed = productCreateRequestSchema.safeParse(body);
      assert.ok(parsed.success, row.id + ' ' + product.slug + ': ' + JSON.stringify(parsed.success ? null : parsed.error.issues[0]));
    }
  }
  assert.equal(expandProducts([{ slug: 'a', title: 'A', sku: 'S' }], 3).map((p: any) => p.sku).join(','), 'S,S-E2,S-E3');
});

test('the plan is deterministic and every order state is present; keys are prefixed per test store', () => {
  for (const row of STORE_PLAN) {
    const first = plan.planStore(storeSpec(row)).orders;
    const second = plan.planStore(storeSpec(row)).orders;
    assert.deepEqual(first, second);
    const states = new Set(first.map((o: any) => o.status));
    for (const s of ['pending', 'confirmed', 'processing', 'dispatched', 'delivered', 'cancelled', 'returned']) assert.ok(states.has(s), row.id + ' ' + s);
    assert.ok(orderKey(row, first[0].key).startsWith('s16-' + row.id.toLowerCase() + '-'));
  }
});
