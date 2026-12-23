// Sprint 16 (EP-41) test seed: the pure plan (no database, no imports of the apps). scripts/test/seed-sprint16.mjs runs it.
// Every address ends in @example.test. Stores reuse the example-stores catalogue (pictures, products, reviews) under new names, so they never collide
// with the example stores of Sprint 15 in the same throwaway database.
import { STORES } from '../../lib/example-stores-catalogue.mjs';
import { databaseNameOf, targetDecision } from '../../lib/example-stores-plan.mjs';

export const EMAIL_DOMAIN = 'example.test';

/** Seller A: Growth plan, three stores and a team. Seller B: Free plan, one store (the Free plan allows 10 products). */
export const SELLERS = Object.freeze([
  { key: 'A', name: 'Ayesha Khan (seller A)', email: 'seller-a@example.test', plan: 'growth' },
  { key: 'B', name: 'Bilal Ahmed (seller B)', email: 'seller-b@example.test', plan: 'free' },
]);

/** Team members of seller A, all on store A1 (Growth: 3 staff seats per store; a cashier holds a cashier seat). */
export const TEAM = Object.freeze([
  { role: 'manager', name: 'Sana Manager', email: 'team-manager@example.test' },
  { role: 'staff', name: 'Usman Staff', email: 'team-staff@example.test' },
  { role: 'support', name: 'Hina Support', email: 'team-support@example.test' },
  { role: 'cashier', name: 'Kamran Cashier', email: 'team-cashier@example.test' },
]);

/** One platform operator per admin level. */
export const ADMINS = Object.freeze([
  { level: 'owner', name: 'S16 Owner Admin', email: 'admin-owner@example.test' },
  { level: 'finance', name: 'S16 Finance Admin', email: 'admin-finance@example.test' },
  { level: 'operations', name: 'S16 Operations Admin', email: 'admin-operations@example.test' },
  { level: 'customer_support', name: 'S16 Support Admin', email: 'admin-support@example.test' },
]);

/** The phone number on store A1's block list (an invented 0300 number outside every customer's range). */
export const BLOCKED_PHONE = '03009990001';

/** Store plan: which catalogue store each test store copies, its new name, owner and size. */
export const STORE_PLAN = Object.freeze([
  { id: 'A1', from: 'bilal-basics', seller: 'A', name: 'S16 A1 Basics', products: 32, orders: 24 },
  { id: 'A2', from: 'bilal-beauty', seller: 'A', name: 'S16 A2 Beauty', products: 32, orders: 22 },
  { id: 'A3', from: 'bilal-attar', seller: 'A', name: 'S16 A3 Attar', products: 32, orders: 22 },
  { id: 'B1', from: 'bilal-time', seller: 'B', name: 'S16 B1 Time', products: 10, orders: 20 },
]);

export const shopperEmail = (fullName) => fullName.toLowerCase().replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '') + '.shopper@' + EMAIL_DOMAIN;

/** Refuses anything but a local database whose name contains "throwaway" (the example-stores guard, no override). */
export function seedTarget(uri) {
  const decision = targetDecision(uri);
  if (!decision.ok) return decision;
  if (!databaseNameOf(uri).toLowerCase().includes('throwaway')) return { ok: false, reason: 'not_throwaway' };
  return { ok: true };
}

const suffixSku = (sku, n) => (sku ? sku + '-E' + n : sku);

/** A copy of a catalogue product with a new slug, title and SKUs ("Edition n"); same pictures and options. */
function editionOf(product, n) {
  const copy = { ...product, slug: product.slug + '-ed' + n, title: product.title + ' (Edition ' + n + ')', featured: false };
  if (product.variants) copy.variants = product.variants.map((variant) => ({ ...variant, sku: suffixSku(variant.sku, n) }));
  else copy.sku = suffixSku(product.sku, n);
  return copy;
}

/** Exactly `count` products: the catalogue's own first, then editions of them in turn. Slugs and SKUs stay unique. */
export function expandProducts(products, count) {
  const out = products.slice(0, count);
  for (let n = 2; out.length < count; n += 1) {
    for (const product of products) {
      if (out.length >= count) break;
      out.push(editionOf(product, n));
    }
  }
  return out;
}

/**
 * The store spec the runner uses: the catalogue store with a new name, the expanded product list, the order count, contact addresses on
 * @example.test and (Free plan) no counter sales. `key` stays the catalogue key: pictures and review texts are found by it.
 */
export function storeSpec(plan, stores = STORES) {
  const base = stores.find((row) => row.key === plan.from);
  if (!base) throw new Error('unknown catalogue store ' + plan.from);
  const products = expandProducts(base.products, plan.products);
  const spec = {
    ...base,
    createName: plan.name,
    name: plan.name,
    orderCount: plan.orders,
    products,
    profile: { ...base.profile, contactEmail: 'store-' + plan.id.toLowerCase() + '@' + EMAIL_DOMAIN },
    testId: plan.id,
  };
  if (plan.seller === 'B') delete spec.pos;
  return spec;
}

/** The idempotency key of an order of a test store (scoped per store by the unique index, prefixed so it is easy to find). */
export const orderKey = (plan, catalogueKey) => 's16-' + plan.id.toLowerCase() + '-' + catalogueKey;

