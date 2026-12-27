import { pakistanToday } from "./format";

/** The reading and writing of the discount code form (sales tools). */

type Messages = Array<{ message?: string }>;

/** Why the server refused: the message about the field first, then the general one. */
export function discountErrorText(body: unknown, fallback: string): string {
  const data = body as { details?: unknown; issues?: Messages; errors?: Messages; error?: unknown } | null;
  const details = Array.isArray(data?.details) ? (data.details as Messages) : undefined;
  return details?.[0]?.message ?? data?.issues?.[0]?.message ?? data?.errors?.[0]?.message ?? (typeof data?.error === "string" ? data.error : fallback);
}

/** The yyyy-mm-dd a date input needs, the day in Pakistan. */
export const toDayInput = (iso: string | null | undefined): string => (iso ? pakistanToday(new Date(iso)) : "");

/** A code runs from the start of its first day to the end of its last, on Pakistan days (no daylight saving there). */
export const dayStart = (day: string): string | null => (day ? new Date(`${day}T00:00:00.000+05:00`).toISOString() : null);
export const dayEnd = (day: string): string | null => (day ? new Date(`${day}T23:59:59.999+05:00`).toISOString() : null);

interface CodeState {
  isActive: boolean;
  usedCount: number;
  maxUses?: number | null;
  startDate?: string | null;
  endDate?: string | null;
}

/** What the list shows: a code that is switched on but that the checkout would refuse is not "active". */
export function discountStatus(code: CodeState, now: number): string {
  if (!code.isActive) return "unset";
  if (code.endDate && Date.parse(code.endDate) < now) return "expired";
  if (typeof code.maxUses === "number" && code.usedCount >= code.maxUses) return "used up";
  if (code.startDate && Date.parse(code.startDate) > now) return "scheduled";
  return "active";
}
