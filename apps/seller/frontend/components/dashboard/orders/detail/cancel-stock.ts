// Moved from app/(dashboard)/s/[storeId]/orders/[id]/page.tsx (S13-B3); the code is unchanged.

import type { OrderStockRestore } from "@markaz/contracts";

const SKIP_WORDS: Record<string, string> = {
  product_deleted: "product deleted",
  variant_deleted: "variant deleted",
};

/** A short plain-words notice of what happened to the stock after a cancel. */
export function stockNoticeText(result: OrderStockRestore): string {
  const parts = ["Order cancelled."];
  if (result.restored.length > 0) {
    parts.push("Back in stock: " + result.restored.map((line) => `${line.qty} × ${line.name}`).join(", ") + ".");
  }
  const notReturned = result.skipped.filter((line) => SKIP_WORDS[line.why]).map((line) => `${line.name} (${SKIP_WORDS[line.why]})`);
  if (notReturned.length > 0) parts.push("Not returned: " + notReturned.join(", ") + ".");
  if (result.failed.length > 0) {
    parts.push("Could not return: " + result.failed.map((line) => line.name).join(", ") + ". Adjust it on the Inventory page.");
  }
  return parts.join(" ");
}
