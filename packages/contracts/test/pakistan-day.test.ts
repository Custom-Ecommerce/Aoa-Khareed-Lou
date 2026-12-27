import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDaysToDay, addPakistanMonths, pakistanDayEnd, pakistanDayRange, pakistanMonthOf, pakistanDayOf, pakistanDayStart, pakistanDayStartOf, PAKISTAN_OFFSET_MS } from '../src/pakistan-day';
import { KARACHI_OFFSET_MS, karachiDayLabel, karachiDayStart } from '../src/payouts';
import { pakistanDayOf as posPakistanDayOf } from '../src/pos';

// S13-B2: the Pakistan-day helper gives exactly what the five old copies gave (their expressions are written out here).
const INSTANTS = [
  '2026-12-23T18:59:59.999Z', // 23:59:59.999 in Pakistan, still the 23rd
  '2026-12-23T19:00:00.000Z', // midnight in Pakistan: the 24th
  '2026-12-31T19:00:00.000Z', // new year in Pakistan
  '2026-02-28T19:30:00.000Z', // the 1st of March in Pakistan
  '2028-02-28T19:30:00.000Z', // a leap day in Pakistan
  '1970-01-01T00:00:00.000Z',
].map((text) => new Date(text));

test('pakistanDayOf is the old "+5 h, ISO date" label (pos, payouts, sales report, seller portal today)', () => {
  for (const at of INSTANTS) {
    const old = new Date(at.getTime() + 5 * 3_600_000).toISOString().slice(0, 10);
    assert.equal(pakistanDayOf(at), old, at.toISOString());
    assert.equal(karachiDayLabel(at), old);
    assert.equal(posPakistanDayOf(at), old);
  }
  assert.equal(pakistanDayOf(new Date('2026-12-23T18:59:59.999Z')), '2026-12-23');
  assert.equal(pakistanDayOf(new Date('2026-12-23T19:00:00.000Z')), '2026-12-24');
});

test('pakistanDayStartOf is the old floor (payouts karachiDayStart, admin KPI periodStarts)', () => {
  const DAY = 86_400_000;
  for (const at of INSTANTS) {
    const old = Math.floor((at.getTime() + 5 * 3_600_000) / DAY) * DAY - 5 * 3_600_000;
    assert.equal(pakistanDayStartOf(at).getTime(), old, at.toISOString());
    assert.equal(karachiDayStart(at).getTime(), old);
  }
  assert.equal(pakistanDayStartOf(new Date('2026-12-23T20:00:00.000Z')).toISOString(), '2026-12-23T19:00:00.000Z');
});

test('pakistanDayStart reads a day label leniently, as the order list did', () => {
  const old = (day: string): number => {
    const [y, m, d] = day.split('-').map(Number);
    return Date.UTC(y as number, (m as number) - 1, d) - 5 * 60 * 60 * 1000;
  };
  for (const day of ['2026-12-24', '2026-01-01', '2028-02-29', '2026-02-30', '2026-13-01']) {
    assert.equal(pakistanDayStart(day).getTime(), old(day), day);
  }
  assert.equal(pakistanDayStart('2026-12-24').toISOString(), '2026-12-23T19:00:00.000Z');
  assert.equal(Number.isNaN(pakistanDayStart('nonsense').getTime()), true);
});

test('addDaysToDay moves a label by whole days, as the sales report did', () => {
  assert.equal(addDaysToDay('2026-12-31', 1), '2027-01-01');
  assert.equal(addDaysToDay('2026-03-01', -1), '2026-02-28');
  assert.equal(addDaysToDay('2026-12-24', -365), '2025-12-24');
});

test('one offset: five hours', () => {
  assert.equal(PAKISTAN_OFFSET_MS, 18_000_000);
  assert.equal(KARACHI_OFFSET_MS, PAKISTAN_OFFSET_MS);
});

// Sprint 17 (decision 20): the month of a moment, the end of a day, a from..to range and calendar months, all in Pakistan time.
test('pakistanMonthOf: the month changes at 19:00 UTC on its last day, also at the year end and after a leap day', () => {
  for (const [utc, month] of [
    ['2026-11-30T18:59:59.999Z', '2026-11'],
    ['2026-11-30T19:00:00.000Z', '2026-12'],
    ['2026-12-31T18:59:59.999Z', '2026-12'],
    ['2026-12-31T19:00:00.000Z', '2027-01'],
    ['2028-02-28T19:00:00.000Z', '2028-02'],
    ['2028-02-29T19:00:00.000Z', '2028-03'],
  ] as const) assert.equal(pakistanMonthOf(new Date(utc)), month, utc);
});

test('pakistanDayEnd is the start of the next day; pakistanDayRange holds both days and is null without any', () => {
  assert.equal(pakistanDayEnd('2026-12-31').toISOString(), '2026-12-31T19:00:00.000Z');
  assert.equal(pakistanDayEnd('2028-02-29').toISOString(), '2028-02-29T19:00:00.000Z');
  assert.equal(pakistanDayEnd('2026-12-23').getTime(), pakistanDayStart('2026-12-24').getTime());
  assert.equal(pakistanDayRange(undefined, null), null);
  assert.equal(pakistanDayRange('', ''), null);
  assert.deepEqual(pakistanDayRange('2026-12-24', undefined), { $gte: new Date('2026-12-23T19:00:00.000Z') });
  assert.deepEqual(pakistanDayRange(null, '2026-12-24'), { $lt: new Date('2026-12-24T19:00:00.000Z') });
  assert.deepEqual(pakistanDayRange('2026-12-01', '2026-12-31'), { $gte: new Date('2026-11-30T19:00:00.000Z'), $lt: new Date('2026-12-31T19:00:00.000Z') });
});

test('addPakistanMonths keeps the Pakistan day and time, clamped to the month: evenings after 19:00 UTC belong to the next day', () => {
  for (const [from, months, to] of [
    ['2026-02-28T20:00:00.000Z', 1, '2026-03-31T20:00:00.000Z'], // 1 March 1 am -> 1 April 1 am (UTC months gave 29 March)
    ['2026-01-31T18:59:59.000Z', 1, '2026-02-28T18:59:59.000Z'], // 31 January -> 28 February
    ['2026-01-31T19:00:00.000Z', 1, '2026-02-28T19:00:00.000Z'], // 1 February -> 1 March
    ['2026-01-30T23:59:00.000Z', 1, '2026-02-27T23:59:00.000Z'], // 31 January 4:59 am -> 28 February 4:59 am
    ['2028-01-30T20:00:00.000Z', 1, '2028-02-28T20:00:00.000Z'], // 31 January -> 29 February (leap)
    ['2028-02-28T20:00:00.000Z', 12, '2029-02-27T20:00:00.000Z'], // 29 February 2028 -> 28 February 2029
    ['2026-12-31T19:00:00.000Z', 1, '2027-01-31T19:00:00.000Z'], // 1 January 2027 -> 1 February 2027
    ['2026-12-15T08:00:00.250Z', 0, '2026-12-15T08:00:00.250Z'],
  ] as const) assert.equal(addPakistanMonths(new Date(from), months).toISOString(), to, from);
  assert.throws(() => addPakistanMonths(new Date(), -1), RangeError);
  assert.throws(() => addPakistanMonths(new Date(), 1.5), RangeError);
});
