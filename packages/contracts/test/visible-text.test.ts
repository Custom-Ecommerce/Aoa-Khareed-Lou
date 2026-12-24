import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hasVisibleText } from '../src/visible-text';
import { productCreateRequestSchema, productUpdateRequestSchema } from '../src/product';
import { categoryCreateRequestSchema } from '../src/category';
import { storefrontCheckoutCustomerSchema } from '../src/checkout';
import { signupRequestSchema } from '../src/auth';
import { platformContactRequestSchema, ticketCreateSchema } from '../src/support';
import { failingPaths } from './helpers';

/** Zero width space, joiners, direction marks, byte order mark: twelve characters nobody can see. */
const INVISIBLE = '\u200B\u200C\u200D\u200E\u200F\u202A\u202C\u2060\u2066\u2069\uFEFF\u00AD';
const CATEGORY = '65a0000000000000000000c1';

test('BUG-S16-086: a text of only invisible characters has nothing to read', () => {
  for (const empty of ['', '   ', '\n\t', '\u00A0\u3000', INVISIBLE, ' ' + INVISIBLE + ' ']) assert.equal(hasVisibleText(empty), false, JSON.stringify(empty));
  // Joiners and marks inside real text are normal: Urdu and emoji families use them.
  for (const real of ['a', '0', 'چوڑی\u200Cدار', '\u200Fاردو', '👨\u200D👩\u200D👧', '🧕', '-']) assert.equal(hasVisibleText(real), true, real);
});

test('BUG-S16-086: names nobody can read are refused where a name is asked', () => {
  const product = { title: INVISIBLE, slug: 'a-1', categories: [CATEGORY], price: 100 };
  assert.deepEqual(failingPaths(productCreateRequestSchema.safeParse(product)), ['title']);
  assert.equal(productCreateRequestSchema.safeParse({ ...product, title: '\u200Fاردو نام' }).success, true);
  assert.deepEqual(failingPaths(productUpdateRequestSchema.safeParse({ title: INVISIBLE })), ['title']);
  assert.ok(failingPaths(categoryCreateRequestSchema.safeParse({ name: INVISIBLE, slug: 'a-1' })).includes('name'));
  const customer = { customerName: 'Ayesha', phone: '0300 1234567', address: 'House 12, Street 4', city: 'Lahore' };
  assert.equal(storefrontCheckoutCustomerSchema.safeParse(customer).success, true);
  for (const field of ['customerName', 'address', 'city']) assert.deepEqual(failingPaths(storefrontCheckoutCustomerSchema.safeParse({ ...customer, [field]: INVISIBLE })), [field]);
  const signup = { name: 'Ayesha', email: 'a@example.test', password: 'long-enough-1' };
  assert.equal(signupRequestSchema.safeParse(signup).success, true);
  for (const name of [' ', INVISIBLE]) assert.deepEqual(failingPaths(signupRequestSchema.safeParse({ ...signup, name })), ['name']);
  assert.ok(failingPaths(platformContactRequestSchema.safeParse({ name: INVISIBLE, email: 'a@example.test', message: 'Hello, a question', consent: true })).includes('name'));
  const ticket = { subject: 'A question', message: 'How do I change this?' };
  assert.equal(ticketCreateSchema.safeParse(ticket).success, true);
  for (const field of ['subject', 'message']) assert.deepEqual(failingPaths(ticketCreateSchema.safeParse({ ...ticket, [field]: INVISIBLE })), [field]);
});
