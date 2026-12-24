// ============================================================================
// formatCurrency
// ----------------------------------------------------------------------------
// Formats a store money amount + currency code into a display-ready price
// string. Extracted from the "Format Price" step of
// packages/store/src/utils/normalize.ts::normalizeProduct.
// ============================================================================

export function formatCurrency(amount: string, currencyCode: string): string {
  if (currencyCode === "PKR") {
    // The same grouping as the product page, the cart and the checkout: "Rs. 11,999" (BUG-S16-043).
    return `Rs. ${Number(amount).toLocaleString("en-PK")}`;
  }

  if (currencyCode === "USD") {
    return `$${amount}`;
  }

  return `${currencyCode} ${amount}`;
}
