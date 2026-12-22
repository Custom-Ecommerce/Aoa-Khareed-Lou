// The template names, the variables a template may use, and the shape of one template (moved from templates.ts, S13-B3).

export const TEMPLATE_NAMES = [
  'order_placed_customer',
  'order_placed_seller',
  'order_confirmed',
  'order_dispatched',
  'order_delivered',
  'order_cancelled',
  'low_stock_seller',
  'out_of_stock_seller',
  // Sprint 4 EP-08: account emails (D-093).
  'password_reset',
  'password_changed',
  'email_verify',
  'email_change_verify',
  // Sprint 4 EP-04.US06: the seller's store went live.
  'store_live',
  // Sprint 4 EP-05.US03: the platform paid the seller, or took a payment back.
  'payout_paid',
  'payout_voided',
  // Sprint 4 EP-07.US04: a store's broadcast to its customers (the seller's own subject and message).
  'broadcast',
  // Sprint 5 EP-13: a shopper asked for a return (to the seller), and the seller's decision (to the shopper).
  'return_requested_seller',
  'return_approved_customer',
  'return_rejected_customer',
  // Sprint 5 EP-21: a shopper left a review (to the seller). EP-28: the optional email about a cart left behind (to the shopper).
  'review_received_seller',
  'abandoned_cart',
  // Sprint 6 EP-12.US02 (CO-82): the platform paused a store, suspended a seller account, or reactivated it.
  'store_paused',
  'account_suspended',
  'account_reactivated',
  // Sprint 6 EP-14 (S6-B4, D-118): manual subscription payments. A payment was claimed (to the platform's support address), confirmed or
  // rejected or voided (to the seller), and a subscription is about to end or has ended (to the seller).
  'payment_claimed',
  'payment_confirmed',
  'payment_rejected',
  'subscription_expiring',
  'subscription_expired',
  // Sprint 6 (S6-B6): an admin invitation (7 day link).
  'admin_invite',
  // Sprint 7 (S7-B4): a shopper wrote to a store (to the seller), a visitor wrote to the platform (to its support address), the store answered a shopper,
  // and the platform answered a seller's support ticket (to the seller).
  'contact_message_store',
  'contact_message_platform',
  'contact_reply',
  'ticket_admin_reply',
  // Sprint 8 (S8-B2, D-118): a store's team: the invite (to the invitee), the invite accepted (to the owner), access removed (to the member).
  'staff_invite',
  'staff_invite_accepted',
  'staff_access_removed',
  // Sprint 8 (S8-B6, D-118): both to the REFERRER: a referred seller signed up (a masked name only), and the free months a referral earned.
  'referral_signed_up',
  'referral_rewarded',
] as const;
export type TemplateName = (typeof TEMPLATE_NAMES)[number];

/** Values a template can be given. Money is formatted by the caller (formatRupees), so templates never compute. */
export const TEMPLATE_VARIABLES = [
  'storeName',
  'customerName',
  'orderNumber',
  'items',
  'total',
  'paymentMethod',
  'trackingLink',
  'courier',
  'trackingNumber',
  'city',
  'dashboardLink',
  'productName',
  'stockLeft',
  'appName',
  'actionLink',
  'validFor',
  'newEmail',
  'storefrontLink',
  'payoutAmount',
  'payoutMethod',
  'payoutReference',
  'voidReason',
  'broadcastSubject',
  'broadcastMessage',
  'unsubscribeLink',
  'emailFooter',
  // Sprint 5 EP-13: the return's number, and the seller's reason when a return is declined.
  'returnNumber',
  'returnReason',
  // Sprint 5 EP-21: the rating ("5 out of 5") and the text of a new review, for the seller's email.
  'reviewRating',
  'reviewText',
  // Sprint 6 EP-12.US02: the reason an operator gave when pausing a store or suspending an account.
  'suspensionReason',
  // Sprint 6 EP-14 (S6-B4): the plan, the amount, the transfer reference, the end of the period, the admin's reason, and the seller's email.
  'planName',
  'paymentAmount',
  'paymentReference',
  'periodEnd',
  'paymentReason',
  'sellerEmail',
  // Sprint 7 (S7-B4): the sender's name, email and phone, the message, a reply, and a ticket's subject.
  'contactName',
  'contactEmail',
  'contactPhone',
  'contactMessage',
  'replyText',
  'ticketSubject',
  // Sprint 8 (S8-B1, D-118): the tax line of an order ("Tax (included): Rs. 170"), only when the order carries tax. Optional in the templates that use it.
  'taxLine',
  // Sprint 8 (S8-B2): the role ("Manager", "Staff", "Support"), the person's name or email, and who invited them.
  'memberRole',
  'memberName',
  'invitedBy',
  // Sprint 8 (S8-B6): the referred seller's MASKED name, the number of free months, and one sentence saying where they apply.
  'referredName',
  'monthsGained',
  'rewardNote',
  // Sprint 15 phase 7B: the platform's name. A built-in variable: every template may use it without declaring it, and a render without a value uses the built-in name.
  'platformName',
] as const;
export type TemplateVariable = (typeof TEMPLATE_VARIABLES)[number];
export type TemplateVars = Partial<Record<TemplateVariable, string>>;


export interface TemplateDefinition {
  /** The variables the texts may use; every one must have a value when rendering. */
  variables: readonly TemplateVariable[];
  /**
   * Variables the texts may use that need no value (Sprint 8, S8-B1: taxLine). A line made of only an optional placeholder is left out entirely when the
   * value is missing or empty, so an order without tax reads exactly as it did before.
   */
  optionalVariables?: readonly TemplateVariable[];
  subject: string;
  /** Lines of the English part. An empty string is a blank line. */
  en: readonly string[];
  /** Lines of the Urdu part, shown below the English one. */
  ur: readonly string[];
  /** One short WhatsApp text (English, then Urdu). */
  whatsapp: string;
}
