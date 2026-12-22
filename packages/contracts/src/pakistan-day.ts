/**
 * S13-B2: the one Pakistan-day helper. Pakistan time (Asia/Karachi) is UTC+5 all year (no daylight saving), so a day is
 * the UTC day of the instant moved forward five hours. Earnings, POS, the order list dates, the sales report, the admin
 * KPI and the dashboard dates used five separate copies of this offset; they use this module now.
 *
 * Only the copies that ALREADY counted Pakistan days use it. The analytics and dashboard counters that still count UTC
 * (or server-local) days are not changed here: that is an approved behaviour change for a later batch (CO-165, CO-185).
 * No zod and no other import: the frontends load this file on its own (@markaz/contracts/pakistan-day).
 */

/** Five hours: Pakistan time is UTC+5, all year. */
export const PAKISTAN_OFFSET_MS = 5 * 60 * 60 * 1000;
export const DAY_MS = 24 * 60 * 60 * 1000;

/** "YYYY-MM-DD" of the Pakistan day an instant falls in. */
export function pakistanDayOf(at: Date): string {
  return new Date(at.getTime() + PAKISTAN_OFFSET_MS).toISOString().slice(0, 10);
}

/** The instant the Pakistan day of `instant` began (midnight in Pakistan, 19:00 UTC the day before). */
export function pakistanDayStartOf(instant: Date): Date {
  const shifted = instant.getTime() + PAKISTAN_OFFSET_MS;
  return new Date(Math.floor(shifted / DAY_MS) * DAY_MS - PAKISTAN_OFFSET_MS);
}

/**
 * The instant a Pakistan calendar day ("YYYY-MM-DD") starts. Lenient, as the order list always was: the caller has
 * already checked the text, and a day like 2026-02-30 rolls over as Date.UTC does. A strict reader is parseKarachiDay.
 */
export function pakistanDayStart(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y as number, (m as number) - 1, d) - PAKISTAN_OFFSET_MS);
}

/** A "YYYY-MM-DD" label moved by whole days (negative goes back). */
export function addDaysToDay(day: string, days: number): string {
  return new Date(Date.parse(day + 'T00:00:00.000Z') + days * DAY_MS).toISOString().slice(0, 10);
}
