/**
 * Sprint 15 phase 8: how the inventory list is ordered and filtered on screen. Out of stock first, then low stock, then the rest; inside each group the order
 * the server gave is kept (a stable sort), so a row never jumps because of something typed in it.
 */
export interface HasAvailability {
  variant: { availability: string };
}

export const availabilityRank = (availability: string): number => (availability === "out_of_stock" ? 0 : availability === "low_stock" ? 1 : 2);

export function orderByUrgency<T extends HasAvailability>(rows: readonly T[]): T[] {
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => availabilityRank(a.row.variant.availability) - availabilityRank(b.row.variant.availability) || a.index - b.index)
    .map((entry) => entry.row);
}

/** The variants that are low or out of stock. */
export function needingAttention<T extends HasAvailability>(rows: readonly T[]): T[] {
  return rows.filter((row) => row.variant.availability !== "in_stock");
}

/** The reasons offered as one tap in the save bar. The first is the default. */
export const STOCK_REASONS = ["Stock count", "Received stock", "Damaged or lost", "Correction"] as const;
