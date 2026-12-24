import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { availablePaymentActions } from "../lib/subscription-payments";

// BUG-S16-060: a level that may read a page but not change it saw the buttons too, and every press was refused by the backend.

const read = (path: string) => readFileSync(join(process.cwd(), ...path.split("/")), "utf8");

test("BUG-S16-060: customer support reads the sellers without Suspend and Store limit", () => {
  const source = read("components/sellers/sellers-view.tsx");
  assert.match(source, /canStatus = useCan\("sellers\.status"\)/);
  assert.match(source, /canLimit = useCan\("sellers\.store_limit"\)/);
  assert.match(source, /\.\.\.\(canStatus \|\| canLimit \? \[/);
});

test("BUG-S16-060: only a level that writes plans sees New plan, Edit and Archive", () => {
  const source = read("components/subscriptions/subscriptions-view.tsx");
  assert.match(source, /canWrite = useCan\("plans\.write"\)/);
  assert.match(source, /\{canWrite \? \(\s*<Button[^>]*onClick=\{\(\) => setEditing\("new"\)\}/);
  assert.match(source, /all\.filter\(\(column\) => canWrite \|\| column\.key !== "actions"\)/);
});

test("BUG-S16-060: the settings are read only without settings.write, and say so", () => {
  const source = read("components/settings/settings-form.tsx");
  assert.match(source, /canWrite = useCan\("settings\.write"\)/);
  assert.match(source, /<fieldset disabled=\{!canWrite\}/);
  assert.match(source, /Only an owner can change the settings\. You can see them here\./);
});

test("BUG-S16-060: voiding a payment is offered to a level that may void, deciding to one that may decide", () => {
  const can = (...caps: string[]) => (capability: string) => caps.includes(capability);
  assert.deepEqual(availablePaymentActions({ status: "confirmed" }, can("payments.decide")), []);
  assert.deepEqual(availablePaymentActions({ status: "confirmed" }, can("payments.decide", "payments.void")), ["void"]);
  assert.deepEqual(availablePaymentActions({ status: "claimed" }, can("payments.decide")), ["confirm", "reject"]);
  assert.deepEqual(availablePaymentActions({ status: "claimed" }, can()), []);
});

test("BUG-S16-060: a link to a page the level cannot open is plain text", () => {
  for (const file of ["components/commission/payout-history-panel.tsx", "components/commission/payouts-panel.tsx", "components/commission/rates-panel.tsx", "components/sellers/sellers-view.tsx"]) {
    assert.match(read(file), /<LevelLink capability="stores\.read" href=\{"\/stores\/" \+/, file);
  }
  const content = read("components/site-content/sections-view.tsx");
  assert.match(content, /useCan\("contact\.read"\)/);
  assert.match(content, /useCan\("platform_banner\.write"\)|useCan\("settings\.read"\)/);
});
