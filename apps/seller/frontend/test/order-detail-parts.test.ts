import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { DashboardOrderDetail, OrderStockRestore } from '@markaz/contracts';
import { checkCourierForm, courierFormFrom, courierOf, readFieldError } from '../components/dashboard/orders/detail/courier-form';
import { stockNoticeText } from '../components/dashboard/orders/detail/cancel-stock';

// S13-B3: the pure parts of the order detail page (moved out of the page) keep their answers.

const order = (fields: Partial<DashboardOrderDetail>): DashboardOrderDetail => fields as unknown as DashboardOrderDetail;

test('the courier form starts from the order: a known courier, an own name under Other, or the first courier', () => {
  assert.deepEqual(courierFormFrom(null), { choice: 'TCS', otherName: '', trackingNumber: '', trackingUrl: '' });
  assert.deepEqual(courierFormFrom(order({ courier: 'Leopards', trackingNumber: 'LP1', trackingUrl: 'https://t.test/1' })), {
    choice: 'Leopards',
    otherName: '',
    trackingNumber: 'LP1',
    trackingUrl: 'https://t.test/1',
  });
  assert.deepEqual(courierFormFrom(order({ courier: 'Rider Bhai', trackingNumber: null, trackingUrl: null } as never)), {
    choice: 'Other',
    otherName: 'Rider Bhai',
    trackingNumber: '',
    trackingUrl: '',
  });
  // "Other" itself as a stored courier name is an own name, not the option.
  assert.deepEqual(courierFormFrom(order({ courier: 'Other' })).choice, 'Other');
  assert.equal(courierFormFrom(order({ courier: 'Other' })).otherName, 'Other');
});

test('the courier name is the option, or the trimmed own name under Other', () => {
  assert.equal(courierOf({ choice: 'TCS', otherName: 'x', trackingNumber: '', trackingUrl: '' }), 'TCS');
  assert.equal(courierOf({ choice: 'Other', otherName: '  My Rider  ', trackingNumber: '', trackingUrl: '' }), 'My Rider');
});

test('the courier form checks the same limits as the server', () => {
  const ok = { choice: 'TCS', otherName: '', trackingNumber: ' 123 ', trackingUrl: '' };
  assert.deepEqual(checkCourierForm(ok), {});
  assert.deepEqual(checkCourierForm({ ...ok, trackingUrl: 'https://t.test/x' }), {});
  assert.deepEqual(checkCourierForm({ ...ok, choice: 'Other', otherName: ' a ' }), { courier: 'Enter the courier name (2 to 40 characters).' });
  assert.deepEqual(checkCourierForm({ ...ok, choice: 'Other', otherName: 'x'.repeat(41) }), { courier: 'Enter the courier name (2 to 40 characters).' });
  assert.deepEqual(checkCourierForm({ ...ok, trackingNumber: '   ' }), { trackingNumber: 'Enter the tracking number (up to 60 characters).' });
  assert.deepEqual(checkCourierForm({ ...ok, trackingNumber: 'x'.repeat(61) }), { trackingNumber: 'Enter the tracking number (up to 60 characters).' });
  assert.deepEqual(checkCourierForm({ ...ok, trackingUrl: 'ftp://t.test' }), { trackingUrl: 'The tracking link must start with http:// or https://.' });
  assert.deepEqual(checkCourierForm({ ...ok, trackingUrl: 'https://' + 'x'.repeat(493) }), { trackingUrl: 'The tracking link must start with http:// or https://.' });
  assert.deepEqual(checkCourierForm({ ...ok, trackingUrl: 'https://' + 'x'.repeat(492) }), {});
});

test('a 400 answer names a known field, or falls back to the message', async () => {
  const answer = (body: unknown) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status: 400 });
  assert.deepEqual(await readFieldError(answer({ error: 'Bad', details: [{ field: 'trackingUrl', message: 'Link is bad' }] })), {
    field: 'trackingUrl',
    message: 'Link is bad',
  });
  assert.deepEqual(await readFieldError(answer({ error: 'Bad', details: [{ field: 'status', message: 'No' }] })), { field: null, message: 'No' });
  assert.deepEqual(await readFieldError(answer({ error: 'Only this' })), { field: null, message: 'Only this' });
  assert.deepEqual(await readFieldError(answer('not json')), { field: null, message: 'Check the details and try again.' });
});

test('the stock notice after a cancel says what went back, what did not, and what failed', () => {
  const none: OrderStockRestore = { restored: [], skipped: [], failed: [] } as unknown as OrderStockRestore;
  assert.equal(stockNoticeText(none), 'Order cancelled.');
  const mixed = {
    restored: [
      { qty: 2, name: 'Lawn Suit (Red)' },
      { qty: 1, name: 'Dupatta' },
    ],
    skipped: [
      { name: 'Old Shirt', why: 'product_deleted' },
      { name: 'Blue Cap', why: 'variant_deleted' },
      { name: 'Gift Card', why: 'not_tracked' },
    ],
    failed: [{ name: 'Scarf' }],
  } as unknown as OrderStockRestore;
  assert.equal(
    stockNoticeText(mixed),
    'Order cancelled. Back in stock: 2 × Lawn Suit (Red), 1 × Dupatta. Not returned: Old Shirt (product deleted), Blue Cap (variant deleted). Could not return: Scarf. Adjust it on the Inventory page.',
  );
});
