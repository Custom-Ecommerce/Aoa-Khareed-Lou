import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatRupees } from '../src/templates';

// S13-B2: pins the message formatter before it shares the contracts helper: whole rupees, minus after the symbol,
// and "Rs. 0" for a value that is not a number (a message never shows NaN).

test('formatRupees in messages rounds, keeps the minus after the symbol and prints Rs. 0 for a value that is not a number', () => {
  assert.equal(formatRupees(2600), 'Rs. 2,600');
  assert.equal(formatRupees(2.5), 'Rs. 3');
  assert.equal(formatRupees(-2.5), 'Rs. -2');
  assert.equal(formatRupees(-0.4), 'Rs. -0');
  assert.equal(formatRupees(-5), 'Rs. -5');
  assert.equal(formatRupees(1234567.5), 'Rs. 1,234,568');
  assert.equal(formatRupees(Number.NaN), 'Rs. 0');
  assert.equal(formatRupees(Number.POSITIVE_INFINITY), 'Rs. 0');
});
