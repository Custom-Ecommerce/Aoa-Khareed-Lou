// Money, item lines and payment-method labels for the messages (moved from templates.ts, S13-B3).

import { formatRupeeAmount, RUPEES_WHOLE_MESSAGE } from '@markaz/contracts/rupees';

/** Whole rupees as the platform prints them: "Rs. 2,600". */
export function formatRupees(amount: number): string {
  return formatRupeeAmount(amount, RUPEES_WHOLE_MESSAGE);
}

export interface ItemLine {
  title: string;
  variantTitle?: string | null;
  quantity: number;
  unitPrice: number;
}

/** The items block of the order emails: one line per item, "Title (Variant) x 2 - Rs. 2,400". */
export function formatItems(items: readonly ItemLine[]): string {
  return items
    .map((item) => {
      const variant = item.variantTitle && item.variantTitle !== 'Default' ? ' (' + item.variantTitle + ')' : '';
      return item.title + variant + ' x ' + item.quantity + ' - ' + formatRupees(item.unitPrice * item.quantity);
    })
    .join('\n');
}

/** How a payment method reads in a message. */
export function paymentMethodLabel(method: unknown): string {
  if (method === 'card') return 'Card';
  if (method === 'cod') return 'Cash on delivery';
  return 'Not set';
}
