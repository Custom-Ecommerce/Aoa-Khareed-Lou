import { test } from 'node:test';
import assert from 'node:assert/strict';
import { karachiDayLabel, pakistanDayOf, resolvePeriod } from '../src/lib/contracts';
import { periodStarts } from '../src/lib/admin-kpi';
import { dayKeys, periodStart } from '../src/lib/analytics';
import { createdAtRange } from '../src/lib/orders';
import { resolveReportRange, salesReportFilter } from '../src/lib/sales-report';
import { statDay } from '../src/lib/storefront-stats';

/*
 * Sprint 16 (T8, checklist 7.18): every reader of days answers the same Pakistan day for the same moment. The risky hours are 19:00 to 24:00 UTC, when it is already
 * tomorrow in Pakistan, and 00:00 to 05:00 there. The clock is always given: no test here reads the real time. Pure functions; no database.
 */

const STORE = '65a000000000000000000011';

/** A moment and the day it is in Pakistan. */
const MOMENTS: ReadonlyArray<readonly [string, string]> = [
  ['2026-12-23T18:59:59.999Z', '2026-12-23'],
  ['2026-12-23T19:00:00.000Z', '2026-12-24'],
  ['2026-12-23T21:30:00.000Z', '2026-12-24'],
  ['2026-12-23T23:59:59.999Z', '2026-12-24'],
  ['2026-12-24T00:00:00.000Z', '2026-12-24'],
  ['2026-12-24T18:59:59.999Z', '2026-12-24'],
  ['2026-12-24T19:00:00.000Z', '2026-12-25'],
  ['2026-12-31T18:59:59.999Z', '2026-12-31'],
  ['2026-12-31T19:00:00.000Z', '2027-01-01'],
  ['2028-02-28T19:00:00.000Z', '2028-02-29'],
  ['2028-02-29T19:00:00.000Z', '2028-03-01'],
];

const inside = (at: Date, start: Date, end: Date): boolean => at >= start && at < end;

test('7.18: every helper names the same Pakistan day, also from 19:00 to 24:00 UTC, over a month, a year and a leap day', () => {
  for (const [utc, day] of MOMENTS) {
    const at = new Date(utc);
    assert.equal(pakistanDayOf(at), day, utc + ' void rule of the counter');
    assert.equal(karachiDayLabel(at), day, utc + ' earnings and broadcast');
    assert.equal(statDay(at), day, utc + ' visit counters');
    assert.equal(dayKeys(periodStart(at, 7), 7).at(-1), day, utc + ' last day of the analytics chart');
    assert.equal(resolveReportRange({}, at).to, day, utc + ' last day of the sales file');
  }
});

test('7.18: "today" has the same start in earnings, analytics, the console overview, the order list and the sales file', () => {
  for (const [utc, day] of MOMENTS) {
    const now = new Date(utc);
    const start = periodStart(now, 1).toISOString();
    const earnings = resolvePeriod({ period: 'today' }, now);
    assert.ok(earnings.ok);
    assert.equal(earnings.start.toISOString(), start, utc + ' earnings');
    assert.equal(periodStarts(now).today.toISOString(), start, utc + ' console overview');
    assert.equal(createdAtRange(day, day)!.$gte!.toISOString(), start, utc + ' order list');
    assert.ok(new Date(start) <= now && now.getTime() - new Date(start).getTime() < 86_400_000, utc);
  }
});

test('7.18: "7 days" and "30 days" are whole Pakistan days ending today, in every reader', () => {
  for (const [utc] of MOMENTS) {
    const now = new Date(utc);
    for (const [days, key] of [[7, 'last7'], [30, 'last30']] as const) {
      const start = periodStart(now, days).toISOString();
      const earnings = resolvePeriod({ period: String(days) as '7' | '30' }, now);
      assert.ok(earnings.ok);
      assert.equal(earnings.start.toISOString(), start, utc + ' earnings ' + days);
      assert.equal(periodStarts(now)[key].toISOString(), start, utc + ' console ' + days);
    }
  }
});

test('7.18: orders of one night fall on the same day in the order list and the sales file', () => {
  const night = MOMENTS.slice(0, 7);
  for (const day of ['2026-12-23', '2026-12-24', '2026-12-25']) {
    const list = createdAtRange(day, day) as { $gte: Date; $lt: Date };
    const file = salesReportFilter(STORE, {} as never, { from: day, to: day }).createdAt as { $gte: Date; $lt: Date };
    const expected = night.filter(([, its]) => its === day).map(([utc]) => utc);
    for (const [name, range] of [['list', list], ['file', file]] as const) {
      assert.deepEqual(night.filter(([utc]) => inside(new Date(utc), range.$gte, range.$lt)).map(([utc]) => utc), expected, name + ' ' + day);
    }
  }
});

test('7.18: December ends at 19:00 UTC on the 31st, so no order is in two months or in none', () => {
  const december = createdAtRange('2026-12-01', '2026-12-31') as { $gte: Date; $lt: Date };
  const january = createdAtRange('2027-01-01', '2027-01-31') as { $gte: Date; $lt: Date };
  assert.equal(december.$gte.toISOString(), '2026-11-30T19:00:00.000Z');
  assert.equal(december.$lt.toISOString(), '2026-12-31T19:00:00.000Z');
  assert.equal(december.$lt.getTime(), january.$gte.getTime());
  const custom = resolvePeriod({ period: 'custom', from: '2026-12-01', to: '2026-12-31' }, new Date('2027-01-05T10:00:00.000Z'));
  assert.ok(custom.ok);
  assert.deepEqual([custom.start.getTime(), custom.end.getTime()], [december.$gte.getTime(), december.$lt.getTime()], 'the earnings of the same month');
});
