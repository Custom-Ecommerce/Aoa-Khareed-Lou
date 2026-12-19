/**
 * Sprint 15 phase 9: the plans shown on the sign-up page, read from the seller backend's public plans endpoint (the same one the marketing pricing page
 * reads), never typed copy. Pure helpers here; the read itself is in app/signup/layout.tsx.
 *
 * What is true and said: every new account starts on the Free plan (a seller with no subscription is on Free, D-118); paid plans are chosen later in Billing.
 * When the plans cannot be read, the page says only what is always true and shows no plan.
 */
export interface SignupPlan {
  key: string;
  name: string;
  priceRs: number;
  /** null: no limit (the contract's "empty for unlimited"). */
  products: number | null;
  stores: number | null;
}

export const FREE_PLAN_KEY = "free";

/** Keeps only well-formed plans from the endpoint's answer ({ data: { plans } }), cheapest first. Anything else is an empty list. */
export function signupPlansFrom(body: unknown): SignupPlan[] {
  const plans = (body as { data?: { plans?: unknown } } | null)?.data?.plans;
  if (!Array.isArray(plans)) return [];
  const out: SignupPlan[] = [];
  for (const raw of plans) {
    const plan = raw as { key?: unknown; name?: unknown; priceRs?: unknown; sortOrder?: unknown; limits?: { products?: unknown; stores?: unknown } };
    if (typeof plan.key !== "string" || typeof plan.name !== "string" || !Number.isInteger(plan.priceRs) || (plan.priceRs as number) < 0) continue;
    const products = plan.limits?.products;
    const stores = plan.limits?.stores;
    const limit = (value: unknown): number | null | undefined => (value === null ? null : Number.isInteger(value) ? (value as number) : undefined);
    const productLimit = limit(products);
    const storeLimit = limit(stores);
    if (productLimit === undefined || storeLimit === undefined) continue;
    out.push({ key: plan.key, name: plan.name, priceRs: plan.priceRs as number, products: productLimit, stores: storeLimit });
  }
  return out.sort((a, b) => a.priceRs - b.priceRs);
}

const count = (n: number, one: string, many: string): string => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
const capitalise = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** "Up to 10 products and 1 store.", "Unlimited products and up to 3 stores." */
export function planLimitText(plan: SignupPlan): string {
  const products = plan.products === null ? "unlimited products" : `up to ${count(plan.products, "product", "products")}`;
  const stores = plan.stores === null ? "unlimited stores" : plan.products === null ? `up to ${count(plan.stores, "store", "stores")}` : count(plan.stores, "store", "stores");
  return `${capitalise(products)} and ${stores}.`;
}

/** "Rs. 2,500 a month"; a free plan reads "Rs. 0 a month" (its name already says Free). */
export function planPriceText(plan: SignupPlan): string {
  return `Rs. ${plan.priceRs.toLocaleString("en-US")} a month`;
}

/** The sentence under the form: always true, with the Free plan's name when it was read. */
export function signupPlanNote(plans: readonly SignupPlan[]): string {
  const free = plans.find((plan) => plan.key === FREE_PLAN_KEY);
  return `Every new account starts on the ${free ? free.name : "Free"} plan. You can change plan at any time in Billing.`;
}
