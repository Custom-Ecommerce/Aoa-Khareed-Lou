import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Referral } from '@/lib/services';
import { periodStarts } from '../src/lib/admin-kpi';
import { orderFilter } from '../src/lib/admin-orders';
import { exportAdminRewards, listAdminReferrals } from '../src/lib/admin-referrals';
import { needsReminder, type SubRow } from '../src/lib/subscription-expiry';
import { computePaymentPeriod } from '../src/lib/subscription-period';

/*
 * Sprint 17 (D-144, decision 20): the places that still counted UTC days count Pakistan days. A Pakistan day starts at 19:00 UTC the day before. Every clock is
 * given; models are stubbed; no database.
 */

const MOMENTS: ReadonlyArray<readonly [string, string]> = [
  ['2026-12-23T18:59:59.999Z', '2026-12-23'],
  ['2026-12-23T19:00:00.000Z', '2026-12-24'],
  ['2026-12-23T21:00:00.000Z', '2026-12-24'], // an order at 2 am in Pakistan
  ['2026-12-23T23:59:59.999Z', '2026-12-24'],
  ['2026-11-30T18:59:59.000Z', '2026-11-30'],
  ['2026-11-30T19:00:00.000Z', '2026-12-01'],
  ['2026-12-31T18:59:59.000Z', '2026-12-31'],
  ['2026-12-31T19:00:00.000Z', '2027-01-01'],
  ['2028-02-28T19:00:00.000Z', '2028-02-29'],
  ['2028-02-29T18:59:59.000Z', '2028-02-29'],
  ['2028-02-29T19:00:00.000Z', '2028-03-01'],
];

type Range = { $gte: Date; $lt: Date };
const holds = (range: Range, utc: string): boolean => new Date(utc) >= range.$gte && new Date(utc) < range.$lt;

test('console orders: the date filter finds an order under its Pakistan day only, and starts where the overview starts', () => {
  for (const [utc, day] of MOMENTS) {
    const range = orderFilter({ from: day, to: day }).createdAt as Range;
    for (const [other, its] of MOMENTS) assert.equal(holds(range, other), its === day, day + ' and ' + other);
    assert.equal(range.$gte.getTime(), periodStarts(new Date(utc)).today.getTime(), utc + ' the overview');
  }
  assert.deepEqual(orderFilter({ from: '2026-12-24' }).createdAt, { $gte: new Date('2026-12-23T19:00:00.000Z') });
  assert.deepEqual(orderFilter({ to: '2026-12-24' }).createdAt, { $lt: new Date('2026-12-24T19:00:00.000Z') });
});

test('console referrals: the sign-up filter and the export of rewards use Pakistan days', async () => {
  const R = Referral as any;
  const saved = { find: R.find, count: R.countDocuments };
  const filters: any[] = [];
  const q: any = { sort: () => q, skip: () => q, limit: () => q, lean: async () => [] };
  R.find = (filter: any) => (filters.push(filter), q);
  R.countDocuments = async () => 0;
  try {
    for (const [, day] of MOMENTS) {
      await listAdminReferrals({ from: day, to: day, page: 1, limit: 20 });
      await exportAdminRewards({ from: day, to: day });
      const [list, file] = [filters.at(-2).createdAt as Range, filters.at(-1).rewardedAt as Range];
      for (const [utc, its] of MOMENTS) {
        assert.equal(holds(list, utc), its === day, 'list ' + day + ' and ' + utc);
        assert.equal(holds(file, utc), its === day, 'file ' + day + ' and ' + utc);
      }
    }
  } finally {
    R.find = saved.find;
    R.countDocuments = saved.count;
  }
});

test('the reminder email goes out on the Pakistan day 7 days before the end, whatever the hour the plan ends', () => {
  const ending = (utc: string): SubRow => ({ _id: 'a', status: 'active', currentPeriodEnd: new Date(utc) });
  for (const [end, lastQuiet, firstDue] of [
    ['2026-12-27T18:30:00.000Z', '2026-12-19T18:59:59.000Z', '2026-12-19T19:00:00.000Z'], // ends 27 December 11:30 pm: from 20 December
    ['2026-12-27T19:00:00.000Z', '2026-12-20T18:59:59.000Z', '2026-12-20T19:00:00.000Z'], // ends 28 December 00:00: from 21 December
    ['2027-01-03T23:59:00.000Z', '2026-12-27T18:59:59.000Z', '2026-12-27T19:00:00.000Z'], // over the year end
    ['2028-03-06T19:00:00.000Z', '2028-02-28T18:59:59.000Z', '2028-02-28T19:00:00.000Z'], // ends 7 March: from the leap day
  ] as const) {
    assert.equal(needsReminder(ending(end), new Date(lastQuiet)), false, end + ' at ' + lastQuiet);
    assert.equal(needsReminder(ending(end), new Date(firstDue)), true, end + ' at ' + firstDue);
    assert.equal(needsReminder(ending(end), new Date(end)), false, end + ' is over');
  }
});

test('a month bought after midnight in Pakistan ends on the same Pakistan date a month later', () => {
  const end = (now: string): string => computePaymentPeriod({ now: new Date(now), planKey: 'growth' }).periodEnd.toISOString();
  assert.equal(end('2026-02-28T20:00:00.000Z'), '2026-03-31T20:00:00.000Z', '1 March 1 am to 1 April 1 am, not 29 March');
  assert.equal(end('2026-02-28T18:59:00.000Z'), '2026-03-28T18:59:00.000Z', '28 February to 28 March');
  assert.equal(end('2028-01-30T20:00:00.000Z'), '2028-02-28T20:00:00.000Z', '31 January to 29 February');
  assert.equal(end('2026-12-31T19:00:00.000Z'), '2027-01-31T19:00:00.000Z', '1 January to 1 February');
});
