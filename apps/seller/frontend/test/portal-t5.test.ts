import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ScanBuffer, codeToLookUp } from "../lib/pos-scanner";
import { EMPTY_CART, finishBlockedReason, paymentState, type Cart } from "../lib/pos-cart";
import { OTHER_PAYMENT_METHODS, paymentTextProblem } from "../lib/pos-cart";
import { typedEntries } from "../lib/pos-cart";
import { voidErrorText } from "../lib/pos-shift-view";
import { discountErrorText } from "../lib/discount-form";
import { dayEnd, dayStart, toDayInput } from "../lib/discount-form";
import { formatArticleDate } from "../lib/articles";
import { discountStatus } from "../lib/discount-form";
//IMPORTS

// Sprint 16 T5: defects of the counter, the sales tools and the money pages that were found by hand in the browser.

const read = (file: string): string => readFileSync(join(process.cwd(), ...file.split("/")), "utf8").replace(/\r\n/g, "\n");

test("BUG-S16-024: a scan is looked up alone, not together with the text left in the search box", () => {
  const buffer = new ScanBuffer();
  let at = 1000;
  for (const key of "gift") buffer.push(key, (at += 180));
  at += 900;
  for (const key of "8964000000002") buffer.push(key, (at += 8));
  assert.equal(codeToLookUp("gift8964000000002", buffer.push("Enter", at + 8)), "8964000000002");
  for (const key of "socks") buffer.push(key, (at += 180));
  assert.equal(codeToLookUp("red socks", buffer.push("Enter", at + 180)), "red socks", "typed by a person: the whole box");
  const counter = read("components/pos/PosCounter.tsx");
  assert.match(counter, /submitCode\(codeToLookUp\(event\.currentTarget\.value, result\)/);
  assert.match(counter, /setQuery\(\(current\) => \(current\.trim\(\) === q \? "" : current\)\)/, "an answer never wipes what was typed or scanned after it");
});

test("BUG-S16-025: the items of the cart stay visible on a low laptop screen", () => {
  const counter = read("components/pos/PosCounter.tsx");
  assert.match(counter, /aria-label="Cart and payment" className="flex min-h-0 flex-1 flex-col overflow-y-auto"/, "the whole column scrolls when it does not fit");
  assert.match(counter, /<div className="min-h-48 flex-1 overflow-y-auto px-4 py-3">/, "the items never shrink away");
  assert.match(counter, /className="sticky bottom-0 [^"]*bg-card[^"]*">\n\s*<Button className="h-14 text-lg" disabled=\{blocked/, "Finish stays in reach");
});

const cartOf = (over: Partial<Cart> = {}): Cart => ({ ...EMPTY_CART, lines: [{ productId: "p", variantId: "v", title: "Socks", variantTitle: "", sku: null, unitPrice: 650, stock: 9, qty: 1 }], ...over });

test("BUG-S16-026: a discount that cannot be read is not taken off, and Finish waits", () => {
  const cart = cartOf();
  const input = { online: true, busy: false, shiftOpen: true, cart, payment: paymentState(cart, 650) };
  assert.equal(finishBlockedReason(input), null);
  assert.equal(finishBlockedReason({ ...input, entryProblem: "A percent discount is at most 100." }), "A percent discount is at most 100.");
  const counter = read("components/pos/PosCounter.tsx");
  assert.match(counter, /edit\(\(current\) => \(\{ \.\.\.current, discount: parsed\.discount \}\)\)/);
  assert.doesNotMatch(counter, /if \(!parsed\.problem\) edit/, "15 % does not stay when the text became 150");
  assert.equal(counter.match(/finishBlockedReason\(\{[^}]*entryProblem/g)?.length, 2, "the button and the F9 key");
});

test("BUG-S16-027: a payment that is not whole rupees is never taken as the exact cash", () => {
  assert.equal(paymentTextProblem(["", " "]), null, "nothing typed: the exact cash, as before");
  assert.equal(paymentTextProblem(["1,000", "Rs. 500"]), null);
  for (const text of ["1000.50", "abc", "-5", "1000 pkr"]) assert.equal(paymentTextProblem(["", text]), "Enter the payment in whole rupees, such as 1000.", text);
  assert.deepEqual([...OTHER_PAYMENT_METHODS], ["card", "jazzcash", "easypaisa", "other"]);
  const counter = read("components/pos/PosCounter.tsx");
  assert.match(counter, /const entryProblem = discountProblem \?\? paymentProblem;/);
  assert.match(counter, /value=\{otherText\[method\] \?\? ""\}/, "the words of the box are the ones that are checked");
});

test("BUG-S16-028: the discount and the payments kept over a reload are back in their boxes", () => {
  const kept = cartOf({ discount: { type: "amount", value: 50 }, payments: [{ method: "cash", amount: 5000 }, { method: "jazzcash", amount: 150 }] });
  assert.deepEqual(typedEntries(kept), { discountType: "amount", discountText: "50", cashText: "5000", otherText: { jazzcash: "150" } });
  assert.deepEqual(typedEntries(cartOf()), { discountType: "percent", discountText: "", cashText: "", otherText: {} });
  const counter = read("components/pos/PosCounter.tsx");
  const restore = counter.slice(counter.indexOf("const kept = parseCounter"), counter.indexOf("setRestored(true)"));
  for (const call of ["setDiscountText(typed.discountText)", "setCashText(typed.cashText)", "setOtherText(typed.otherText)", "setSplitOpen("]) assert.ok(restore.includes(call), call);
});

test("BUG-S16-029: a void without an answer says to look at the sales, not to press Finish", () => {
  assert.equal(voidErrorText(0, null, null), "The connection dropped before the answer came. Close this and open Recent sales again to see if the sale was voided.");
  assert.equal(voidErrorText(403, "PIN_INVALID", "x"), "That PIN is not right.");
  assert.equal(voidErrorText(409, "SHIFT_NOT_OPEN", "Open a shift first: the cash goes in or out of your drawer."), "Open a shift first: the cash goes in or out of your drawer.");
  assert.match(read("components/pos/RecentSalesSheet.tsx"), /setVoidError\(voidErrorText\(/);
});

test("BUG-S16-030: the browser does not put a saved login into the manager PIN and the void reason", () => {
  const dialog = read("components/pos/ApprovalDialog.tsx");
  const pin = dialog.slice(dialog.indexOf('id="approval-pin"'), dialog.indexOf("autoFocus"));
  assert.match(pin, /autoComplete="new-password"/, "browsers ignore off on a password box");
  assert.match(read("components/pos/RecentSalesSheet.tsx"), /id="void-reason"[^>]*autoComplete="off"/);
});

test("BUG-S16-031: a refused discount code says what is wrong, not only Invalid request", () => {
  const refused = { error: "Invalid request", code: "VALIDATION_FAILED", details: [{ path: ["value"], message: "A percentage must be between 1 and 100" }] };
  assert.equal(discountErrorText(refused, "Could not save this code."), "A percentage must be between 1 and 100");
  assert.equal(discountErrorText({ error: "A discount with this code already exists" }, "x"), "A discount with this code already exists");
  assert.equal(discountErrorText({ issues: [{ message: "Too long" }] }, "x"), "Too long");
  assert.equal(discountErrorText(null, "Could not save this code."), "Could not save this code.");
  assert.match(read("app/(dashboard)/s/[storeId]/discounts/page.tsx"), /setFormError\(discountErrorText\(data, /);
});

test("BUG-S16-032: a discount code starts and ends on Pakistan days, whatever the computer is set to", () => {
  assert.equal(dayStart("2026-12-24"), "2026-12-23T19:00:00.000Z");
  assert.equal(dayEnd("2026-12-24"), "2026-12-24T18:59:59.999Z");
  assert.equal(toDayInput("2026-12-23T19:00:00.000Z"), "2026-12-24", "read back as the day that was typed");
  assert.equal(toDayInput("2026-12-24T18:59:59.999Z"), "2026-12-24");
  assert.equal(dayStart(""), null);
  assert.equal(dayEnd(""), null);
  assert.equal(toDayInput(null), "");
});

test("BUG-S16-033: broadcasts and articles show the date in Pakistan, whatever the computer is set to", () => {
  const page = read("app/(dashboard)/s/[storeId]/broadcast/page.tsx");
  assert.match(page, /\{formatDateTime\(row\.createdAt\)\}/);
  assert.equal(page.includes("toLocaleString("), false);
  const zone = process.env.TZ;
  process.env.TZ = "America/New_York";
  try {
    assert.equal(formatArticleDate("2026-12-23T19:30:00.000Z"), "24 Dec 2026");
  } finally {
    if (zone === undefined) delete process.env.TZ;
    else process.env.TZ = zone;
  }
});

test("BUG-S16-034: the broadcast page does not say there is nothing while it is still loading", () => {
  const page = read("app/(dashboard)/s/[storeId]/broadcast/page.tsx");
  assert.match(page, /history\.length === 0 && !historyError && !firstHistory\.loading \?/);
  assert.match(page, /customers\.length === 0 && !customersBusy && !customersError && !firstCustomers\.loading \?/);
  assert.equal(page.match(/<TableSkeleton /g)?.length, 2, "both lists show that they are loading");
});

test("BUG-S16-035: billing offers card payments only where the platform takes them, and keeps cash on delivery on otherwise", () => {
  const page = read("app/(dashboard)/s/[storeId]/billing/page.tsx");
  assert.match(page, /const cardAvailable = settings\.data\?\.settings\?\.payments\.cardAvailable === true;/);
  assert.match(page, /\{cardAvailable \? \(\s*<div[^>]*>\s*<Label htmlFor="card"/, "no card switch while cards are off");
  assert.match(page, /<Switch id="cod" checked=\{codEnabled\} disabled=\{codLocked\}/);
  assert.match(page, /const codLocked = codEnabled && !cardAvailable;/);
  assert.match(page, /so it stays on\./);
});

test("BUG-S16-036: after asking for a plan the message points to where the payment details are", () => {
  const section = read("components/dashboard/SubscriptionSection.tsx");
  assert.equal(section.includes("Payment details are ready below."), false);
  assert.equal(section.match(/"Payment details are ready above the plans\."/g)?.length, 2);
  assert.ok(section.indexOf('"Pay for the "') < section.indexOf('title="Plans"'), "the details stand above the plans");
});

test("BUG-S16-037: a code that is over, used up or not started yet is not shown as Active", () => {
  const now = Date.parse("2026-12-24T10:00:00.000Z");
  const code = { isActive: true, usedCount: 0 };
  assert.equal(discountStatus(code, now), "active");
  assert.equal(discountStatus({ ...code, endDate: "2026-12-23T18:59:59.999Z" }, now), "expired");
  assert.equal(discountStatus({ ...code, startDate: "2026-12-25T19:00:00.000Z" }, now), "scheduled");
  assert.equal(discountStatus({ ...code, maxUses: 2, usedCount: 2 }, now), "used up");
  assert.equal(discountStatus({ ...code, isActive: false, endDate: "2026-12-23T18:59:59.999Z" }, now), "unset", "switched off stays as it was");
  assert.match(read("app/(dashboard)/s/[storeId]/discounts/page.tsx"), /<StatusBadge status=\{discountStatus\(d, Date\.now\(\)\)\} \/>/);
});
