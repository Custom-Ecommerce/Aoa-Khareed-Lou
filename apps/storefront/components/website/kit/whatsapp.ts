/**
 * The cash on delivery confirmation message the seller portal prepares for an order (apps/seller/frontend/lib/fraud-view.ts, confirmationMessage), filled in
 * for the example order in the portal shot (Bilal Attar & Perfumes, order ORD-8YUNWWMV for Iqra Naveed, Rs. 4,180). A copy, because the marketing site cannot
 * import the portal's code; apps/seller/frontend/test/concept-whatsapp.test.ts fails if the two ever differ, so the concepts never show words the product
 * does not send.
 */
export const EXAMPLE_ORDER = { storeName: "Bilal Attar & Perfumes", customerName: "Iqra Naveed", orderNumber: "ORD-8YUNWWMV", total: "Rs. 4,180" } as const;

export const EXAMPLE_MESSAGE = {
  english: `Hi ${EXAMPLE_ORDER.customerName}, this is ${EXAMPLE_ORDER.storeName}. Please confirm your order ${EXAMPLE_ORDER.orderNumber} (${EXAMPLE_ORDER.total}, cash on delivery). Reply YES to confirm or tell us what to change.`,
  urdu: `السلام علیکم ${EXAMPLE_ORDER.customerName}، یہ ${EXAMPLE_ORDER.storeName} ہے۔ براہ کرم اپنا آرڈر ${EXAMPLE_ORDER.orderNumber} (${EXAMPLE_ORDER.total}، کیش آن ڈیلیوری) کنفرم کریں۔ تصدیق کے لیے YES لکھیں یا بتائیں کیا تبدیل کرنا ہے۔`,
} as const;
