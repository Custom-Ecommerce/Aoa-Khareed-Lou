// What the seller's Home shows (S12-B3: moved out of the page so the portal's /api/dashboard/home can answer it in one request).
// Server only. A read that fails is null: its figure or line is left out or says it is not available, and is never shown as zero.
import type { DashboardOrderListResponse, Order as PayloadOrderDoc } from "@markaz/contracts";
import type { ListEnvelope as PayloadFindResponse } from "@markaz/api-compat";
import type { StoreReadiness } from "@markaz/contracts/store-settings";
import { canUse, roleCan, roleSeesMenu } from "@/lib/role-access";
import { pakistanToday } from "@/lib/format";

const PAYLOAD_API_URL = process.env.SELLER_BACKEND_API_URL || "http://localhost:4001";

export interface HomeData {
  /** Pakistan days, as the orders page filters. */
  today: string;
  monthStart: string;
  all: DashboardOrderListResponse | null;
  todays: DashboardOrderListResponse | null;
  months: DashboardOrderListResponse | null;
  /** The money of this month's delivered orders, or null. */
  sales: number | null;
  recent: PayloadOrderDoc[] | null;
  lowStock: number | null;
  products: number | null;
  openCarts: number | null;
  unreadMessages: number | null;
  plan: unknown;
  readiness: StoreReadiness | null;
}

/** One authenticated read for the active store; null when it cannot be had. */
async function read(token: string, storeId: string, path: string): Promise<unknown> {
  try {
    const res = await fetch(`${PAYLOAD_API_URL}${path}`, {
      headers: { Authorization: `JWT ${token}`, "x-store-id": storeId },
      cache: "no-store",
    });
    return res.ok ? ((await res.json()) as unknown) : null;
  } catch {
    return null;
  }
}

const asCount = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);
const totalOf = (body: unknown): number | null => asCount((body as { totalDocs?: unknown } | null)?.totalDocs);

/** The order list's own answer: its counts by status and the orders waiting for a call. */
async function orderCounts(token: string, storeId: string, range = ""): Promise<DashboardOrderListResponse | null> {
  const body = (await read(token, storeId, `/api/orders?limit=1${range}`)) as DashboardOrderListResponse | null;
  return body && typeof body.counts?.all === "number" ? body : null;
}

/** The money of the orders placed since `since` and delivered. Null rather than a part sum when there are more than one read holds. */
async function deliveredSales(token: string, storeId: string, since: string): Promise<number | null> {
  const where = encodeURIComponent(
    JSON.stringify({ and: [{ store: { equals: storeId } }, { status: { equals: "delivered" } }, { createdAt: { greater_than_equal: since } }] })
  );
  const data = (await read(token, storeId, `/api/orders?where=${where}&limit=1000&depth=0`)) as PayloadFindResponse<PayloadOrderDoc> | null;
  if (!data || !Array.isArray(data.docs) || data.totalDocs > data.docs.length) return null;
  return data.docs.reduce((sum, order) => sum + (order.total ?? 0), 0);
}

async function recentOrders(token: string, storeId: string): Promise<PayloadOrderDoc[] | null> {
  const where = encodeURIComponent(JSON.stringify({ store: { equals: storeId } }));
  const data = (await read(token, storeId, `/api/orders?where=${where}&limit=8&sort=-createdAt&depth=0`)) as PayloadFindResponse<PayloadOrderDoc> | null;
  return data && Array.isArray(data.docs) ? data.docs : null;
}

/** Everything Home needs for one store, asking only for what the role may see. `live`: a live store has no setup card to read. */
export async function readHome(token: string, storeId: string, role: string, live: boolean): Promise<HomeData> {
  const today = pakistanToday(new Date());
  const monthStart = today.slice(0, 8) + "01";
  const seesOrders = roleSeesMenu(role, "/orders");
  const seesMoney = canUse(role, "earnings");
  const skip = Promise.resolve(null);
  const store = encodeURIComponent(storeId);

  const [all, todays, months, sales, recent, lowStock, products, carts, messages, plan, readinessBody] = await Promise.all([
    seesOrders ? orderCounts(token, storeId) : skip,
    seesOrders ? orderCounts(token, storeId, `&from=${today}&to=${today}`) : skip,
    seesOrders ? orderCounts(token, storeId, `&from=${monthStart}&to=${today}`) : skip,
    seesMoney ? deliveredSales(token, storeId, new Date(`${monthStart}T00:00:00+05:00`).toISOString()) : skip,
    seesOrders ? recentOrders(token, storeId) : skip,
    roleSeesMenu(role, "/inventory") ? read(token, storeId, "/api/products?limit=1&stock=low") : skip,
    roleSeesMenu(role, "/products") ? read(token, storeId, "/api/products?limit=1") : skip,
    roleSeesMenu(role, "/abandoned-carts") ? read(token, storeId, `/api/stores/${store}/abandoned-carts?status=open&limit=1`) : skip,
    roleSeesMenu(role, "/inbox") ? read(token, storeId, "/api/contactMessages?status=new&limit=1") : skip,
    canUse(role, "billing") ? read(token, storeId, `/api/stores/${store}/plan-usage`) : skip,
    !live && roleCan(role, "settings.read") ? read(token, storeId, `/api/stores/${store}/readiness`) : skip,
  ]);

  return {
    today,
    monthStart,
    all,
    todays,
    months,
    sales,
    recent,
    lowStock: totalOf(lowStock),
    products: totalOf(products),
    openCarts: asCount((carts as { openCount?: unknown } | null)?.openCount),
    unreadMessages: totalOf(messages),
    plan,
    readiness: readinessBody && Array.isArray((readinessBody as StoreReadiness).items) ? (readinessBody as StoreReadiness) : null,
  };
}
