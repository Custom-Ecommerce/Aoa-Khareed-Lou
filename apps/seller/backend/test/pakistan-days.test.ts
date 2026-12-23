import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { DailyStat, Order, Product, ProductDailyStat } from '@/lib/services';
import { buildAnalytics, byDayStatusPipeline, dayKeys, periodStart } from '../src/lib/analytics';
import { readDashboardNumbers } from '../src/lib/dashboard-numbers';
import { recordOrderStat, statDay } from '../src/lib/storefront-stats';
import { trafficDays } from '../src/lib/admin-traffic';
import { aggregateResult, matchDoc, runPipeline } from './helpers/aggregate';

/*
 * Sprint 13 (S13-B6, CO-165 / CO-185): the analytics, the dashboard counters and the visit counters count Pakistan days (Asia/Karachi, UTC+5, no daylight
 * saving), not UTC days and not the server's own day. A Pakistan day starts at 19:00 UTC the day before. Models are stubbed; no database.
 */

const STORE = '65a000000000000000000011';

type Row = Record<string, any>;

/** 23:59:59.999 on 25 November in Pakistan, and the first instant of 26 November there. */
const LAST_PK_MOMENT_25 = new Date('2026-11-25T18:59:59.999Z');
const PK_MIDNIGHT_26 = new Date('2026-11-25T19:00:00.000Z');
/** 00:30 on 26 November in Pakistan, while it is still 25 November in UTC. */
const PK_0030_26 = new Date('2026-11-25T19:30:00.000Z');

let orders: Row[];
let stats: Row[];
let filters: Row[];
let pipelines: Row[][];
let restore: () => void = () => {};

const query = (value: () => unknown) => {
  const q: any = { select: () => q, sort: () => q, limit: () => q, lean: async () => value() };
  return q;
};

beforeEach(() => {
  orders = [];
  stats = [];
  filters = [];
  pipelines = [];
  const O = Order as any;
  const D = DailyStat as any;
  const V = ProductDailyStat as any;
  const P = Product as any;
  const saved = { o: O.aggregate, of: O.find, oc: O.countDocuments, d: D.find, du: D.updateOne, v: V.aggregate, p: P.find, pc: P.countDocuments };
  O.aggregate = (pipeline: Row[]) => (pipelines.push(pipeline), aggregateResult(() => orders, pipeline));
  O.find = () => query(() => []);
  O.countDocuments = async (filter: Row) => (filters.push(filter), orders.filter((row) => matchDoc(row, filter)).length);
  D.find = (filter: Row) => query(() => stats.filter((row) => matchDoc(row, filter)));
  D.updateOne = async (filter: Row) => (stats.push({ ...filter }), { matchedCount: 0 });
  V.aggregate = async (pipeline: Row[]) => runPipeline([], pipeline);
  P.find = () => query(() => []);
  P.countDocuments = async () => 0;
  restore = () => {
    O.aggregate = saved.o;
    O.find = saved.of;
    O.countDocuments = saved.oc;
    D.find = saved.d;
    D.updateOne = saved.du;
    V.aggregate = saved.v;
    P.find = saved.p;
    P.countDocuments = saved.pc;
  };
});
afterEach(() => restore());

const sale = (n: number, createdAt: Date, total: number): Row => ({
  _id: '65a0000000000000000e' + String(n).padStart(4, '0'),
  store: new mongoose.Types.ObjectId(STORE),
  status: 'confirmed',
  city: 'Karachi',
  total,
  items: [],
  createdAt,
});

test('a period starts at midnight in Pakistan (19:00 UTC the day before), also when UTC is still on the day before', () => {
  assert.equal(periodStart(PK_0030_26, 1).toISOString(), '2026-11-25T19:00:00.000Z', '00:30 in Pakistan: today began half an hour ago');
  assert.equal(periodStart(LAST_PK_MOMENT_25, 1).toISOString(), '2026-11-24T19:00:00.000Z', '23:59 in Pakistan: still 25 November');
  assert.equal(periodStart(PK_MIDNIGHT_26, 7).toISOString(), '2026-11-19T19:00:00.000Z');
  assert.equal(periodStart(new Date('2026-11-25T15:30:00.000Z'), 90).toISOString(), '2026-08-27T19:00:00.000Z');
});

test('the day keys are Pakistan days: at 00:30 in Pakistan the last key is already the new day', () => {
  assert.deepEqual(dayKeys(periodStart(PK_0030_26, 3), 3), ['2026-11-24', '2026-11-25', '2026-11-26']);
  assert.deepEqual(dayKeys(periodStart(LAST_PK_MOMENT_25, 3), 3), ['2026-11-23', '2026-11-24', '2026-11-25']);
});

test('the day-and-status pipeline groups the orders by their Pakistan day', () => {
  const group = byDayStatusPipeline('store', PK_MIDNIGHT_26)[1]!.$group;
  assert.deepEqual(group._id.day, { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: '+05:00' } });
});

test('analytics: an order at 19:00 UTC counts on the NEXT Pakistan day, one a millisecond earlier on the day before', async () => {
  orders = [sale(1, LAST_PK_MOMENT_25, 1000), sale(2, PK_MIDNIGHT_26, 2500), sale(3, new Date('2026-11-25T00:30:00.000Z'), 400)];
  const out = await buildAnalytics(STORE, '7d', PK_0030_26);
  const daily = out.revenue.daily;
  assert.equal(daily.length, 7);
  assert.deepEqual(daily.at(-1), { date: '2026-11-26', amount: 2500, orders: 1 }, 'today in Pakistan holds only the order made after midnight there');
  assert.deepEqual(daily.at(-2), { date: '2026-11-25', amount: 1400, orders: 2 }, '05:30 and 23:59 in Pakistan are both 25 November');
  assert.equal(out.totalOrders, 3);
  assert.equal(pipelines[0]![0]!.$match.createdAt.$gte.toISOString(), '2026-11-19T19:00:00.000Z');
  assert.deepEqual(out.traffic.map((day) => day.date), daily.map((day) => day.date), 'visits use the same Pakistan days');
});

test('analytics: the visit counters of the period are read by Pakistan day labels', async () => {
  stats = [
    { store: STORE, day: '2026-11-26', visits: 5 },
    { store: STORE, day: '2026-11-19', visits: 7 },
  ];
  const out = await buildAnalytics(STORE, '7d', PK_0030_26);
  assert.deepEqual([out.traffic[0], out.traffic.at(-1)], [{ date: '2026-11-20', visits: 0 }, { date: '2026-11-26', visits: 5 }]);
});

test('dashboard: "orders today" and "this month" start at midnight in Pakistan, whatever the server clock zone is', async () => {
  const firstOfDecemberPk = new Date('2026-11-30T19:30:00.000Z');
  orders = [sale(1, new Date('2026-11-30T18:59:59.999Z'), 300), { ...sale(2, new Date('2026-11-30T19:10:00.000Z'), 700), status: 'delivered' }];
  const out = await readDashboardNumbers(STORE, 'owner', firstOfDecemberPk);
  const today = filters.find((f) => f.createdAt !== undefined);
  assert.equal(today!.createdAt.$gte.toISOString(), '2026-11-30T19:00:00.000Z');
  assert.equal(out.ordersToday, 1, 'the order at 23:59 on 30 November in Pakistan is yesterday');
  const month = pipelines.find((p) => p[0]?.$match?.status === 'delivered');
  assert.equal(month![0]!.$match.createdAt.$gte.toISOString(), '2026-11-30T19:00:00.000Z', '1 December in Pakistan');
  assert.equal(out.revenueThisMonth, 700);
  assert.equal(out.salesToday, 700, 'sales today: only the order after midnight in Pakistan');
  assert.equal(out.salesThisWeek, 1000);
});

test('dashboard: one minute before midnight in Pakistan, the month and the day are still the old ones', async () => {
  await readDashboardNumbers(STORE, 'owner', new Date('2026-11-30T18:59:00.000Z'));
  const today = filters.find((f) => f.createdAt !== undefined);
  assert.equal(today!.createdAt.$gte.toISOString(), '2026-11-29T19:00:00.000Z');
  const month = pipelines.find((p) => p[0]?.$match?.status === 'delivered');
  assert.equal(month![0]!.$match.createdAt.$gte.toISOString(), '2026-10-31T19:00:00.000Z', '1 November in Pakistan');
});

test('visit counters: the day label is the Pakistan day (19:00 UTC is already tomorrow)', async () => {
  assert.equal(statDay(LAST_PK_MOMENT_25), '2026-11-25');
  assert.equal(statDay(PK_MIDNIGHT_26), '2026-11-26');
  assert.equal(statDay(new Date('2026-11-25T00:00:00.000Z')), '2026-11-25', '05:00 in Pakistan');
  await recordOrderStat(STORE, PK_0030_26);
  assert.deepEqual(stats, [{ store: STORE, day: '2026-11-26' }]);
});

test('admin traffic: the fourteen days end on the Pakistan day', () => {
  assert.deepEqual([trafficDays(PK_0030_26)[0], trafficDays(PK_0030_26).at(-1)], ['2026-11-13', '2026-11-26']);
  assert.deepEqual([trafficDays(LAST_PK_MOMENT_25)[0], trafficDays(LAST_PK_MOMENT_25).at(-1)], ['2026-11-12', '2026-11-25']);
});
