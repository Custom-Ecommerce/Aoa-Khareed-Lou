import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as access from "../lib/role-access";
import { firstSteps } from "../lib/home-view";

// BUG-S16-058: a role that may read a page but not change it saw the buttons too, and every press was refused by the backend.

const read = (path: string) => readFileSync(join(process.cwd(), ...path.split("/")), "utf8");
const page = (path: string) => read("app/(dashboard)/s/[storeId]/" + path + "/page.tsx");
const open = { allowedNext: ["confirmed"], canCancel: true, canEditTracking: true, canMarkCollected: true, id: "o1" };

test("BUG-S16-058: support reads an order without the buttons that change it; owner, manager and staff keep them", () => {
  assert.deepEqual(access.orderForRole("support", open), { allowedNext: [], canCancel: false, canEditTracking: false, canMarkCollected: false, id: "o1" });
  assert.deepEqual(access.orderForRole("someone-new", open).allowedNext, [], "an unknown role gets none");
  for (const role of ["owner", "manager", "staff", undefined]) assert.equal(access.orderForRole(role, open), open);
  assert.match(page("orders/[id]"), /orderForRole\(activeStore\.role, query\.data\)/);
  assert.match(read("components/dashboard/orders/ConfirmationPanel.tsx"), /canDecide = roleCan\(activeStore\.role, "orders\.write"\) &&/);
});

test("BUG-S16-058: a cashier reads the product list; the add, edit and import pages say the role cannot open them", () => {
  for (const path of ["/products/new", "/products/import", "/products/6aedfd804a37759929e8a89d"]) {
    assert.equal(access.roleMayOpen("cashier", "/s/s1" + path), false, path);
    for (const role of ["owner", "manager", "staff"]) assert.equal(access.roleMayOpen(role, "/s/s1" + path), true, role + path);
  }
  assert.equal(access.roleMayOpen("cashier", "/s/s1/products"), true);
  assert.match(read("components/dashboard/ProductsList.tsx"), /<ProductsTable [^>]*canWrite=\{canWrite\}/);
  const table = read("components/dashboard/ProductsTable.tsx");
  assert.match(table, /if \(!canWrite\) return null;/);
  assert.match(table, /canWrite \? listColumns : listColumns\.slice\(1, -1\)/);
});

test("BUG-S16-058: a cashier reads the stock without the controls that change it", () => {
  const source = page("inventory");
  assert.match(source, /canWrite = roleCan\(useDashboard\(\)\.activeStore\.role, "inventory\.write"\)/);
  assert.match(source, /if \(!canWrite\) return <span className="text-sm tabular-nums">/);
  assert.match(source, /canWrite \? \(\s*<SaveBar/);
});

test("BUG-S16-058: only a role that may refund sees the refund button", () => {
  assert.match(page("returns"), /canRefund && ret\.status === "received"/);
});

test("BUG-S16-058: the first steps ask for a product only of who can add one", () => {
  const keys = (role: string) => firstSteps({ role, productCount: 0, activeTheme: "classic", live: false }).map((step) => step.key);
  assert.deepEqual(keys("cashier"), []);
  assert.deepEqual(keys("staff"), ["product"]);
});

test("BUG-S16-059: links and buttons beside a page's main work follow the role too: customer export, fraud settings, domain set-up", () => {
  assert.match(page("customers"), /roleCan\(activeStore\.role, "customers\.export"\) \? \(\s*<Button/);
  assert.match(page("blocklist"), /canUse\(activeStore\.role, "fraud"\) \? <BackLink/);
  assert.equal(read("components/dashboard/online-store/StoreOverview.tsx").match(/canUse\(role, "domain"\) \? \(\s*<(Link|p)/g)?.length, 2);
});
