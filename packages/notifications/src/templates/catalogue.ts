// Every template, keyed by name, in the same key order as before the split (S13-B3); Object.keys(TEMPLATES) shows this order.

import type { TemplateDefinition, TemplateName } from './names';
import { ACCOUNT_TEMPLATES } from './account';
import { BILLING_TEMPLATES } from './billing';
import { ORDER_TEMPLATES } from './orders';
import { TEAM_SUPPORT_TEMPLATES } from './team-support';

export const TEMPLATES: Record<TemplateName, TemplateDefinition> = {
  order_placed_customer: ORDER_TEMPLATES.order_placed_customer,
  order_placed_seller: ORDER_TEMPLATES.order_placed_seller,
  order_confirmed: ORDER_TEMPLATES.order_confirmed,
  order_dispatched: ORDER_TEMPLATES.order_dispatched,
  order_delivered: ORDER_TEMPLATES.order_delivered,
  order_cancelled: ORDER_TEMPLATES.order_cancelled,
  low_stock_seller: ORDER_TEMPLATES.low_stock_seller,
  out_of_stock_seller: ORDER_TEMPLATES.out_of_stock_seller,
  password_reset: ACCOUNT_TEMPLATES.password_reset,
  password_changed: ACCOUNT_TEMPLATES.password_changed,
  email_verify: ACCOUNT_TEMPLATES.email_verify,
  email_change_verify: ACCOUNT_TEMPLATES.email_change_verify,
  store_live: ACCOUNT_TEMPLATES.store_live,
  return_requested_seller: ORDER_TEMPLATES.return_requested_seller,
  return_approved_customer: ORDER_TEMPLATES.return_approved_customer,
  return_rejected_customer: ORDER_TEMPLATES.return_rejected_customer,
  review_received_seller: ORDER_TEMPLATES.review_received_seller,
  abandoned_cart: ORDER_TEMPLATES.abandoned_cart,
  store_paused: ACCOUNT_TEMPLATES.store_paused,
  account_suspended: ACCOUNT_TEMPLATES.account_suspended,
  account_reactivated: ACCOUNT_TEMPLATES.account_reactivated,
  payout_paid: BILLING_TEMPLATES.payout_paid,
  payout_voided: BILLING_TEMPLATES.payout_voided,
  payment_claimed: BILLING_TEMPLATES.payment_claimed,
  payment_confirmed: BILLING_TEMPLATES.payment_confirmed,
  payment_rejected: BILLING_TEMPLATES.payment_rejected,
  subscription_expiring: BILLING_TEMPLATES.subscription_expiring,
  subscription_expired: BILLING_TEMPLATES.subscription_expired,
  referral_signed_up: BILLING_TEMPLATES.referral_signed_up,
  referral_rewarded: BILLING_TEMPLATES.referral_rewarded,
  admin_invite: TEAM_SUPPORT_TEMPLATES.admin_invite,
  staff_invite: TEAM_SUPPORT_TEMPLATES.staff_invite,
  staff_invite_accepted: TEAM_SUPPORT_TEMPLATES.staff_invite_accepted,
  staff_access_removed: TEAM_SUPPORT_TEMPLATES.staff_access_removed,
  contact_message_store: TEAM_SUPPORT_TEMPLATES.contact_message_store,
  contact_message_platform: TEAM_SUPPORT_TEMPLATES.contact_message_platform,
  contact_reply: TEAM_SUPPORT_TEMPLATES.contact_reply,
  ticket_admin_reply: TEAM_SUPPORT_TEMPLATES.ticket_admin_reply,
  broadcast: TEAM_SUPPORT_TEMPLATES.broadcast,
};
