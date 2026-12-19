import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

/** Sprint 15 phase 9 part D: the chart library on demand, and the fixes the Lighthouse and probe runs found. */
const read = (file: string): string => readFileSync(join(process.cwd(), ...file.split("/")), "utf8").replace(/\r\n/g, "\n");

test("the analytics page loads the chart library only through next/dynamic, with a skeleton of the chart's own height", () => {
  const page = read("app/(dashboard)/s/[storeId]/analytics/page.tsx");
  assert.doesNotMatch(page, /from "recharts"/, "no static import of the chart library in the page");
  assert.match(page, /dynamic\(\(\) => import\("@\/components\/dashboard\/analytics\/DailyBarChart"\)/);
  assert.match(page, /ssr: false/);
  assert.match(page, /loading: \(\) => <Skeleton className="h-full w-full rounded-xl" \/>/);
  assert.match(page, /<div className=\{REVENUE_HEIGHT\}>/);
  assert.match(page, /<div className=\{VISITS_HEIGHT\}>/);
  assert.match(read("components/dashboard/analytics/DailyBarChart.tsx"), /from "recharts"/);
});

test("no other portal page imports the chart library directly", () => {
  for (const file of ["app/(dashboard)/s/[storeId]/page.tsx", "app/(dashboard)/s/[storeId]/earnings/page.tsx", "app/(dashboard)/s/[storeId]/orders/page.tsx"]) {
    assert.doesNotMatch(read(file), /from "recharts"/, file);
  }
});

test("order tab counts are full-strength text (Lighthouse contrast)", () => {
  assert.doesNotMatch(read("app/(dashboard)/s/[storeId]/orders/page.tsx"), /tabular-nums opacity-70/);
});

test("the store layout starts with a skip link to the page's main, as the admin console does (keyboard pass)", () => {
  const layout = read("app/(dashboard)/s/[storeId]/layout.tsx");
  assert.match(layout, /<a\n\s+href="#main-content"\n\s+className="sr-only focus:not-sr-only/);
  assert.match(layout, />\n\s+Skip to content\n\s+<\/a>/);
  assert.match(layout, /<SidebarInset id="main-content" tabIndex=\{-1\}/);
  assert.ok(layout.indexOf("Skip to content") < layout.indexOf("<DashboardSidebar"), "the skip link comes before the sidebar");
});

test("the home page's needs-attention rows show a focus ring, not only a faint tint (keyboard pass)", () => {
  assert.match(read("components/dashboard/home/NeedsAttention.tsx"), /focus-visible:bg-muted\/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset/);
});
