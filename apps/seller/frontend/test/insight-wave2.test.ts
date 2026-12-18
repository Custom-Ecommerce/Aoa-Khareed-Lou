import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import type { Analytics } from "@markaz/contracts/analytics";
import { kpiCards, revenueSummary, statusRows, visitsSummary } from "../lib/analytics-view";

// Sprint 15 phase 8, part C: analytics, earnings, billing, settings and account.

const read = (path: string): string => readFileSync(join(process.cwd(), ...path.split("/")), "utf8").replace(/\r\n/g, "\n");

const empty = { totalOrders: 0, avgOrderValue: 0, revenue: { daily: [{ date: "2026-12-01", amount: 0, orders: 0 }] }, funnel: { steps: [{ key: "visits", count: 0, fromPrevious: null }], overall: 0 } } as unknown as Pick<Analytics, "totalOrders" | "avgOrderValue" | "revenue" | "funnel">;

test("a period with no orders and no visits shows dashes with an honest hint, never zeros and never a trend", () => {
  const cards = kpiCards(empty);
  assert.deepEqual(cards.map((card) => card.value), ["—", "—", "—", "—"]);
  assert.ok(cards[0]!.hint.includes("No orders"));
  assert.equal(cards.some((card) => /%|up|down|vs /.test(card.value + card.hint)), false, "no invented comparison");
});

test("the four figures come from the answer: revenue is the sum of the days, rupees are whole and written Rs.", () => {
  const data = {
    totalOrders: 3,
    avgOrderValue: 2500,
    revenue: { daily: [{ date: "2026-12-01", amount: 5000, orders: 2 }, { date: "2026-12-02", amount: 2500, orders: 1 }] },
    funnel: { steps: [{ key: "visits", count: 1234, fromPrevious: null }], overall: 0 },
  } as unknown as Pick<Analytics, "totalOrders" | "avgOrderValue" | "revenue" | "funnel">;
  const [revenue, orders, average, visits] = kpiCards(data);
  assert.equal(revenue!.value, "Rs. 7,500");
  assert.equal(orders!.value, "3");
  assert.equal(average!.value, "Rs. 2,500");
  assert.equal(visits!.value, "1,234");
});

test("the chart summaries say the total and the best day, or say there is nothing", () => {
  assert.equal(revenueSummary([{ date: "2026-12-01", amount: 0 }]), "Revenue per day: no sales in this period.");
  assert.equal(
    revenueSummary([{ date: "2026-12-01", amount: 1000 }, { date: "2026-12-02", amount: 4000 }]),
    "Revenue per day over 2 days: Rs. 5,000 in total, the best day 12-02 with Rs. 4,000.",
  );
  assert.equal(visitsSummary([{ date: "2026-12-01", visits: 0 }]), "Visits per day: none in this period.");
  assert.ok(visitsSummary([{ date: "2026-12-01", visits: 3 }, { date: "2026-12-02", visits: 9 }]).includes("12 in total, the busiest day 12-02 with 9"));
});

test("orders by status: most first, empty statuses left out, a bar never vanishes beside a count", () => {
  const rows = statusRows({ pending: 2, delivered: 40, cancelled: 0, returned: 1 });
  assert.deepEqual(rows.map((row) => row.label), ["Delivered", "Pending", "Returned"]);
  assert.equal(rows[0]!.width, 100);
  assert.ok(rows.every((row) => row.width >= 4));
  assert.deepEqual(statusRows({}), []);
});

test("the analytics page: figures first, every chart has a text summary and a table, no pie, no ten-pixel axis text, no PKR", () => {
  const page = read("app/(dashboard)/s/[storeId]/analytics/page.tsx");
  assert.ok(page.indexOf("kpiCards(data)") < page.indexOf('title="From visit to order"'));
  assert.equal((page.match(/<ChartTableFallback/g) ?? []).length, 2);
  assert.equal((page.match(/role="img" aria-label=/g) ?? []).length, 2);
  assert.equal(/PKR|PieChart|fontSize: 10/.test(page), false);
  assert.ok(page.includes("var(--chart-1)") && page.includes("var(--chart-2)"), "token colours");
});

test("earnings: rupees are written Rs. like the rest of the portal, the commission explanation reads the real rates, 44 px controls, a sticky ledger header", () => {
  const page = read("app/(dashboard)/s/[storeId]/earnings/page.tsx");
  assert.ok(page.includes("How commission works") && page.includes("commissionRatesText(rates)"));
  assert.ok(page.includes("rates !== null"), "no explanation without the rates from the server");
  assert.ok(page.includes("stickyHeader") && !page.includes("clay"));
  assert.equal(/PKR/.test(read("lib/earnings.ts") + read("lib/channel-report-view.ts")), false);
});

test("billing: one primary button that is on only when a switch changed, no legacy clay buttons, a skeleton for the plan, radios that are whole-card targets", () => {
  const page = read("app/(dashboard)/s/[storeId]/billing/page.tsx");
  assert.ok(page.includes("disabled={saving || !changed}") && !page.includes("clay"));
  const section = read("components/dashboard/SubscriptionSection.tsx");
  assert.ok(section.includes("Loading your plan…</span>") && !section.includes("clay"));
  assert.ok(section.includes("peer sr-only"));
  assert.ok(read("components/appearance/AppearanceCard.tsx").includes("<RadioDot"));
});

test("the billing page meters stores, products and staff seats from the plan-usage answer, and holds the banner's place so nothing moves when it arrives", () => {
  const banner = read("components/dashboard/PlanBanner.tsx");
  assert.ok(banner.includes("allUsageBars(usage)") && banner.includes("reserve && !settled"));
  const page = read("app/(dashboard)/s/[storeId]/billing/page.tsx");
  assert.ok(page.includes("<PlanBanner full reserve />") && page.includes("planReady"));
});

test("pictures: a Cloudinary picture is asked for at the size it is drawn, any other address is left alone, a picture that fails shows the quiet mark", async () => {
  const { thumbUrl } = await import("../lib/thumb-url");
  assert.equal(
    thumbUrl("https://res.cloudinary.com/demo/image/upload/v1/shop/a.jpg", 48),
    "https://res.cloudinary.com/demo/image/upload/c_fill,f_auto,q_auto,w_96,h_96/v1/shop/a.jpg",
  );
  assert.equal(thumbUrl("https://localhost:4100/example-stores/a.webp", 48), "https://localhost:4100/example-stores/a.webp");
  assert.equal(thumbUrl("https://res.cloudinary.com/demo/video/upload/v1/a.mp4", 48), "https://res.cloudinary.com/demo/video/upload/v1/a.mp4");
  const thumb = read("components/dashboard/shared/Thumb.tsx");
  assert.ok(thumb.includes('"use client"') && thumb.includes("onError={() => setFailed(true)}") && thumb.includes("naturalWidth === 0"));
  assert.ok(thumb.includes("width={size} height={size}"), "the picture has its size before it loads");
});

test("inventory: each variant row (card and table) shows the product's picture through the shared Thumb, at the product list's size, lazy, with the same fallback", () => {
  const page = read("app/(dashboard)/s/[storeId]/inventory/page.tsx");
  assert.equal((page.match(/<Thumb src=\{row\.product\.imageUrl\} className="size-12" \/>/g) ?? []).length, 2);
  assert.ok(read("components/dashboard/shared/Thumb.tsx").includes('loading="lazy"'));
  assert.ok(read("components/dashboard/ProductsTable.tsx").includes('<Thumb src={product.imageUrl} className="size-12" />'));
});
