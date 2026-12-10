/**
 * Sprint 15 phase 6 (direction round): the NEW words of the three homepage concepts. Every string here is new copy that is NOT in the admin's Site content yet,
 * and every one is marked for the owner's approval in the report (S15-P6-DIRECTION_REPORT.md, "New strings for approval"). Where Site content already has the
 * words (the hero headline and lead, the button labels, the closing call to action, support, footer, brand name), the concepts read those instead (story.ts).
 *
 * Rules kept: English only; nothing invented (no numbers, customers, testimonials, logos or ratings); every product claim matches what the product does today
 * (checked against the code, see the report). APPROVAL: all of NEW_COPY.
 */
export const NEW_COPY = {
  hook: {
    title: "Your shop runs on WhatsApp chats and a copybook.",
    lead: "Orders arrive in messages, calls and comments. Payments, parcels and returns live on paper and in your memory. It works, until the busy week.",
  },
  painsTitle: "How selling feels today",
  painsLead: "Five scenes from a busy week.",
  walkthroughTitle: "A real store, in the real portal",
  walkthroughLead: "Every screen below is the product as it is today, filled with an example store we set up for this page.",
  pains: [
    { key: "orders", pill: "ORDERS", title: "Orders in many places", body: "A DM here, a voice note there, a call at the counter. Nothing tells you which ones are still open." },
    { key: "cod", pill: "COD", title: "Cash on delivery, never confirmed", body: "A parcel goes out, nobody answers the door, and it comes back unopened." },
    { key: "parcels", pill: "PARCELS", title: "Tracking and returns in a copybook", body: "Tracking numbers, couriers and returns are written by hand, and the page you need is never the one that is open." },
    { key: "stock", pill: "STOCK", title: "The shop and the website disagree", body: "The last piece sold at the counter this morning. Online, it is still for sale." },
    { key: "developer", pill: "STORE", title: "No developer, no online store", body: "A website sounds like a project with a programmer and a monthly bill. So the shop stays on WhatsApp." },
  ],
  turn: {
    pill: "MARKAZIFY",
    bridge: "One place for all of it.",
  },
  walkthrough: {
    label: "Example store",
    dashboard: { pill: "DASHBOARD", title: "Start the day with what needs you", body: "Calls to make, orders to pack, parcels to hand over and products running low, in one list on the home screen." },
    orders: { pill: "ORDERS", title: "Confirm cash on delivery before you dispatch", body: "Each order comes with a confirmation message written for you, in English and Urdu. Send it from your own WhatsApp, then record what the customer said." },
    message: { caption: "The prepared message, as the portal writes it for this example order" },
    tracking: { pill: "TRACKING", title: "Courier and tracking on every order", body: "Keep the courier, the tracking number and the tracking link with the order. Print the label and the packing slip from the same page." },
    products: { pill: "PRODUCTS", title: "Products, prices in rupees, stock", body: "Photos, variants, categories and stock counts, all in one catalogue." },
    analytics: { pill: "ANALYTICS", title: "Reports from your own orders", body: "Sales and orders over time, worked out from the orders in your store." },
    pos: { pill: "POS", title: "Sell at the counter too", body: "A point-of-sale screen for shop sales. A counter sale takes stock from the same count your online store shows." },
    themes: { pill: "STORE", title: "Four storefront themes, on phones first", body: "Pick a theme, add your products and your store is online. No code." },
  },
  proof: {
    pill: "PROOF",
    title: "See it working",
    examples: "Four example stores we set up to show the product, each in a different theme. They are examples, not customers.",
    plansTitle: "Start on the Free plan",
    plansNote: "These limits are read from the live plans.",
    plansUnavailable: "The plans could not be loaded just now. See the pricing page for the current plans.",
    supportPill: "SUPPORT",
  },
  closing: {
    pill: "START",
  },
  footer: {
    concept: "Direction round concept, not the live home page.",
  },
} as const;

/** The four example stores of phase 5D (seed data on the throwaway database): their name, the storefront theme each uses, and what they sell. */
export const EXAMPLE_STORES = [
  { key: "basics", name: "Bilal Basics", theme: "Milli", sells: "Socks and innerwear", headline: "Everyday basics, properly made" },
  { key: "beauty", name: "Bilal Beauty", theme: "Rang", sells: "Makeup and skincare", headline: "Soft colour, everyday skin" },
  { key: "attar", name: "Bilal Attar & Perfumes", theme: "Noor", sells: "Attar, perfume and bakhoor", headline: "Attar, filled by hand" },
  { key: "time", name: "Bilal Time", theme: "Stiletto", sells: "Watches and straps", headline: "Time, well kept" },
] as const;

export type ExampleStoreKey = (typeof EXAMPLE_STORES)[number]["key"];

/**
 * Concept B's copybook page: the example store's own recent orders exactly as the portal home shot lists them (portal-home.webp), written out by hand. The same
 * rows then appear in the real orders list, which is the point of the page. Example data, labelled as such; no invented order.
 */
export const EXAMPLE_LEDGER = {
  caption: "The example store's orders, kept the old way",
  rows: [
    { name: "Ayesha Siddiqui", city: "Karachi", total: "Rs 2,020", note: "COD, call to confirm" },
    { name: "Omer Sheikh", city: "Quetta", total: "Rs 2,220", note: "COD, call to confirm" },
    { name: "Usman Ghani", city: "Islamabad", total: "Rs 2,120", note: "COD, call to confirm" },
    { name: "Iqra Naveed", city: "Lahore", total: "Rs 4,180", note: "Courier, tracking number?" },
  ],
} as const;
