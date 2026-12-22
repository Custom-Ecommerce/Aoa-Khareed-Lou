/**
 * S13-B2: the one rupee formatter. Every screen and message prints "Rs." with a dot, then the amount with thousands
 * separators. The copies it replaces differed on purpose in four ways, so those are options, and each caller keeps
 * exactly what it printed before:
 *   round       Math.round first (whole rupees) or keep the decimals as toLocaleString prints them
 *   minus       "Rs. -5" (after the symbol, the default) or "-Rs. 5" (before the symbol)
 *   notFinite   the text for NaN or Infinity; absent: printed as toLocaleString prints it ("Rs. NaN")
 *   locale      'en-US' (default) or 'en-PK'; both print the same digits on Node 22, kept so nothing can drift
 * No zod and no other import: the frontends load this file on its own (@markaz/contracts/rupees).
 */

export interface RupeeFormat {
  round?: boolean;
  minus?: 'after-symbol' | 'before-symbol';
  notFinite?: string;
  locale?: 'en-US' | 'en-PK';
}

/** As the dashboard lists print it: decimals kept, "Rs. -5", "Rs. NaN". */
export const RUPEES_AS_IS: RupeeFormat = {};
/** As the earnings and payout screens print it: whole rupees, "-Rs. 500", "-" for a value that is not a number. */
export const RUPEES_WHOLE_SIGNED: RupeeFormat = { round: true, minus: 'before-symbol', notFinite: '-' };
/** As the emails and WhatsApp messages print it: whole rupees, "Rs. -5", "Rs. 0" for a value that is not a number. */
export const RUPEES_WHOLE_MESSAGE: RupeeFormat = { round: true, notFinite: 'Rs. 0' };

export function formatRupeeAmount(amount: number, format: RupeeFormat = RUPEES_AS_IS): string {
  if (format.notFinite !== undefined && !Number.isFinite(amount)) return format.notFinite;
  const value = format.round ? Math.round(amount) : amount;
  const locale = format.locale ?? 'en-US';
  if (format.minus === 'before-symbol') return (value < 0 ? '-' : '') + 'Rs. ' + Math.abs(value).toLocaleString(locale);
  return 'Rs. ' + value.toLocaleString(locale);
}
