import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatRupeeAmount, RUPEES_AS_IS, RUPEES_WHOLE_MESSAGE, RUPEES_WHOLE_SIGNED } from '../src/rupees';

// S13-B2: each preset prints exactly what the copy it replaced printed (the old expressions are written out here).
const INPUTS = [0, -0, 5, -5, 0.4, -0.4, 2.5, -2.5, 1234.5678, 1234567.5, -1234567.5, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY];

test('the default (formatRs, overview money, channel pkr, analytics, subscription-payment-admin) is "Rs. " + toLocaleString("en-US")', () => {
  for (const amount of INPUTS) {
    assert.equal(formatRupeeAmount(amount), 'Rs. ' + amount.toLocaleString('en-US'), String(amount));
    assert.equal(formatRupeeAmount(amount, RUPEES_AS_IS), 'Rs. ' + amount.toLocaleString('en-US'), String(amount));
  }
});

test('whole and signed (earnings formatPkr, payouts formatRupees) is the old rounding with the minus before the symbol', () => {
  const old = (amount: number): string => {
    if (!Number.isFinite(amount)) return '-';
    const whole = Math.round(amount);
    return (whole < 0 ? '-' : '') + 'Rs. ' + Math.abs(whole).toLocaleString('en-US');
  };
  for (const amount of INPUTS) assert.equal(formatRupeeAmount(amount, RUPEES_WHOLE_SIGNED), old(amount), String(amount));
  assert.equal(formatRupeeAmount(-500, RUPEES_WHOLE_SIGNED), '-Rs. 500');
});

test('whole for messages (notifications formatRupees) prints Rs. 0 for a value that is not a number', () => {
  const old = (amount: number): string => 'Rs. ' + (Number.isFinite(amount) ? Math.round(amount) : 0).toLocaleString('en-US');
  for (const amount of INPUTS) assert.equal(formatRupeeAmount(amount, RUPEES_WHOLE_MESSAGE), old(amount), String(amount));
});

test('en-PK, with and without rounding (tax view, POS receipts)', () => {
  for (const amount of INPUTS) {
    assert.equal(formatRupeeAmount(amount, { locale: 'en-PK' }), 'Rs. ' + amount.toLocaleString('en-PK'), String(amount));
    assert.equal(formatRupeeAmount(amount, { locale: 'en-PK', round: true }), 'Rs. ' + Math.round(amount).toLocaleString('en-PK'), String(amount));
  }
});

test('the symbol is "Rs." with a dot, never "Rs" alone', () => {
  for (const format of [RUPEES_AS_IS, RUPEES_WHOLE_SIGNED, RUPEES_WHOLE_MESSAGE]) assert.match(formatRupeeAmount(1, format), /^-?Rs\. /);
});
