import type { PipelineStage } from 'mongoose';
import type { AdminTraffic } from '@markaz/contracts';
import { addDaysToDay, pakistanDayOf } from '@markaz/contracts/pakistan-day';
import { ADMIN_TRAFFIC_DAYS } from '@/lib/contracts';
import { assertCan, DailyStat } from '@/lib/services';

/*
 * Sprint 8 (S8-B7, D-118): the platform's visits and orders per day for the admin overview, from the anonymous counters. ONE aggregation over a bounded
 * window (the last 14 Pakistan days since S13-B6, CO-165; index {day}); no store, no person, only sums.
 */

export function trafficDays(now: Date): string[] {
  const today = pakistanDayOf(now);
  return Array.from({ length: ADMIN_TRAFFIC_DAYS }, (_, i) => addDaysToDay(today, -(ADMIN_TRAFFIC_DAYS - 1 - i)));
}

export function trafficPipeline(days: readonly string[]): Array<Record<string, unknown>> {
  return [
    { $match: { day: { $gte: days[0], $lte: days[days.length - 1] } } },
    { $group: { _id: '$day', visits: { $sum: '$visits' }, orders: { $sum: '$orders' } } },
  ];
}

const whole = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.round(value) : 0);

export async function buildAdminTraffic(now: Date = new Date()): Promise<AdminTraffic> {
  assertCan('admin', 'read', 'stores');
  const days = trafficDays(now);
  const rows = (await DailyStat.aggregate(trafficPipeline(days) as unknown as PipelineStage[])) as unknown as Array<{ _id: unknown; visits?: unknown; orders?: unknown }>;
  const byDay = new Map(rows.map((row) => [String(row._id), row]));
  return { days: days.map((day) => ({ day, visits: whole(byDay.get(day)?.visits), orders: whole(byDay.get(day)?.orders) })) };
}
