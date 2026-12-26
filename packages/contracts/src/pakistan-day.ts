/**
 * S13-B2: the one Pakistan-day helper. Pakistan time (Asia/Karachi) is UTC+5 all year (no daylight saving), so a day is
 * the UTC day of the instant moved forward five hours. Earnings, POS, the order list dates, the sales report, the admin
 * KPI and the dashboard dates used five separate copies of this offset; they use this module now.
 *
 * Sprint 17 (D-144, decision 20): every business day and month uses it now, also the billing dates and periods, the subscription emails, the
 * console's order, referral and audit filters, and the daily and monthly limits. Stored times stay UTC; only the boundary is Pakistan's.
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

/** The instant a Pakistan calendar day ("YYYY-MM-DD") is over: the start of the next one (exclusive). */
export function pakistanDayEnd(day: string): Date {
  return new Date(pakistanDayStart(day).getTime() + DAY_MS);
}

/** The bounds of an inclusive from..to in Pakistan days, as a database filter takes them. Null when neither is given. */
export function pakistanDayRange(from: string | null | undefined, to: string | null | undefined): Record<string, Date> | null {
  if (!from && !to) return null;
  return { ...(from ? { $gte: pakistanDayStart(from) } : {}), ...(to ? { $lt: pakistanDayEnd(to) } : {}) };
}

/** "YYYY-MM" of the Pakistan month an instant falls in. */
export function pakistanMonthOf(at: Date): string {
  return pakistanDayOf(at).slice(0, 7);
}

/**
 * Adds whole calendar months in Pakistan time: the Pakistan date and time of day stay, the day is clamped to the length of the target month
 * (31 January + 1 month is the last day of February). `months` may be 0 or more.
 */
export function addPakistanMonths(from: Date, months: number): Date {
  if (!Number.isInteger(months) || months < 0) throw new RangeError('months must be a whole number of 0 or more');
  const local = new Date(from.getTime() + PAKISTAN_OFFSET_MS); // read with the getUTC functions: the clock in Pakistan
  const [year, month] = [local.getUTCFullYear(), local.getUTCMonth() + months];
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const timeOfDay = local.getTime() - Date.UTC(year, local.getUTCMonth(), local.getUTCDate());
  return new Date(Date.UTC(year, month, Math.min(local.getUTCDate(), lastDay)) + timeOfDay - PAKISTAN_OFFSET_MS);
}

/** A "YYYY-MM-DD" label moved by whole days (negative goes back). */
export function addDaysToDay(day: string, days: number): string {
  return new Date(Date.parse(day + 'T00:00:00.000Z') + days * DAY_MS).toISOString().slice(0, 10);
}
