import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

// Sprint 15 phase 9, part A: the remaining seller portal pages (customers, inbox, returns, reviews, carts, blocklist, support) and their shared parts.

const read = (path: string): string => readFileSync(join(process.cwd(), ...path.split("/")), "utf8").replace(/\r\n/g, "\n");
const page = (route: string): string => read(`app/(dashboard)/s/[storeId]/${route}/page.tsx`);

const WAVE3_PAGES = ["customers", "customers/[key]", "inbox", "returns", "reviews", "abandoned-carts", "blocklist", "support", "support/new", "support/[id]"] as const;

test("the shared parts of wave 3 exist", () => {
  for (const name of ["FilterChips", "ClientPager", "BackLink", "KeyValueList", "DetailLayout", "Timeline", "ConfirmDialog", "SearchField"]) {
    assert.equal(existsSync(join(process.cwd(), "components", "dashboard", "shared", `${name}.tsx`)), true, name);
  }
});

test("filter chips are pressed buttons with a filled selected state and 44 px on a phone", () => {
  const chips = read("components/dashboard/shared/FilterChips.tsx");
  assert.match(chips, /aria-pressed=\{on\}/);
  assert.match(chips, /min-h-11/);
  assert.match(chips, /bg-primary text-primary-foreground/, "the choice is a fill, not a tinted text");
  assert.match(chips, /role="group" aria-label=\{label\}/);
});

test("the client pager says where it landed and its buttons are 44 px on a phone", () => {
  const pager = read("components/dashboard/shared/ClientPager.tsx");
  assert.match(pager, /aria-live="polite"/);
  assert.match(pager, /h-11 md:h-9/);
  assert.match(pager, /if \(totalPages <= 1\) return null/);
});

test("the confirmation names the object, cannot be dismissed while busy and says what happens", () => {
  const dialog = read("components/dashboard/shared/ConfirmDialog.tsx");
  assert.match(dialog, /!next && busy \? undefined/);
  assert.match(dialog, /variant=\{destructive \? "destructive" : "default"\}/);
  assert.match(page("blocklist"), /title=\{removing \? `Remove \$\{label\(removing\)\} from the blocklist\?`/);
  assert.match(page("abandoned-carts"), /`Remove the cart of \$\{displayPhone\(removing\.phone\)\}\?`/);
  assert.match(page("customers/[key]"), /title=\{`Block \$\{who\}\?`\}/);
  assert.match(page("support/[id]"), /title=\{`Close "\$\{ticket\.subject\}"\?`\}/);
});

test("removing an abandoned cart now asks first (it used to delete on the first tap)", () => {
  const carts = page("abandoned-carts");
  assert.match(carts, /onClick=\{\(\) => setRemoving\(cart\)\}/);
  assert.doesNotMatch(carts, /onClick=\{\(\) => void remove\(cart\)\}/);
});

test("every wave 3 page loads with a skeleton or the shared states, never a bare 'Loading…' line", () => {
  for (const route of WAVE3_PAGES) {
    const source = page(route);
    assert.doesNotMatch(source, /aria-hidden="true" \/> Loading/, route);
    assert.doesNotMatch(source, /<LoadingState \/>|<LoadingRows /, route);
  }
  for (const route of ["customers", "inbox", "returns", "reviews", "abandoned-carts", "blocklist", "support"]) {
    assert.match(page(route), /TableSkeleton/, route);
    assert.match(page(route), /ErrorState/, route);
    assert.match(page(route), /EmptyState/, route);
  }
});

test("lists use the shared chips and pager instead of their own markup", () => {
  for (const route of ["customers", "inbox", "returns", "reviews", "abandoned-carts", "support"]) {
    assert.match(page(route), /<FilterChips/, route);
  }
  for (const route of ["customers", "inbox", "returns", "abandoned-carts", "support"]) {
    assert.match(page(route), /<ClientPager/, route);
    assert.doesNotMatch(page(route), /totalPages > 1 \? \(/, route);
  }
});

test("dates are written one way ('30 Nov 2026'), never with the browser's locale", () => {
  for (const route of WAVE3_PAGES) {
    assert.doesNotMatch(page(route), /toLocaleDateString/, route);
  }
});

test("no legacy clay buttons and no 'backend' wording on these pages", () => {
  for (const route of WAVE3_PAGES) {
    assert.doesNotMatch(page(route), /variant="clay(-soft)?"/, route);
    assert.doesNotMatch(page(route), /reach the backend/, route);
  }
});

test("the platform's name on these pages is the live one from the brand module", () => {
  for (const route of ["reviews", "support", "support/[id]", "referrals"]) {
    const source = page(route);
    assert.match(source, /usePlatformName\(\)/, route);
    assert.doesNotMatch(source, /AoaKhareedLou/, route);
  }
});

test("detail pages have a way back and two columns from 1024 px", () => {
  for (const route of ["customers/[key]", "support/[id]", "support/new", "blocklist"]) {
    assert.match(page(route), /<BackLink href=/, route);
  }
  assert.match(page("customers/[key]"), /<DetailLayout/);
  assert.match(page("support/[id]"), /<DetailLayout/);
  assert.match(read("components/dashboard/shared/DetailLayout.tsx"), /lg:grid-cols-\[minmax\(0,1fr\)_20rem\]/);
});

test("threads are shown as text on a timeline, never as markup", () => {
  assert.match(page("support/[id]"), /<Timeline/);
  assert.match(page("inbox"), /<Timeline/);
  assert.match(read("components/dashboard/shared/Timeline.tsx"), /<ol aria-label=\{label\}/);
  for (const path of ["components/dashboard/shared/Timeline.tsx", "components/dashboard/shared/KeyValueList.tsx"]) {
    assert.equal(read(path).includes("dangerouslySetInnerHTML"), false, path);
  }
});

test("a customer that is not found gets an empty state with the way back, not a bare notice", () => {
  const detail = page("customers/[key]");
  assert.match(detail, /<PageHeader title="Customer not found" \/>/);
  assert.match(detail, /query\.errorStatus === 404 \|\| query\.errorStatus === 400/);
  assert.match(detail, /Back to customers/);
});

test("the broadcast page is honest about WhatsApp: the seller sends each message", () => {
  const broadcast = page("broadcast");
  assert.match(broadcast, /You send each WhatsApp message yourself/);
  assert.doesNotMatch(broadcast, /automatic(ally)? (send|sent) (on|by) WhatsApp|WhatsApp API/i);
});

test("the new ticket form uses labelled fields with inline errors and moves focus to the first problem", () => {
  const form = page("support/new");
  assert.match(form, /<FormField id="ticket-subject" label="Subject" required/);
  assert.match(form, /focusFirst\(found\)/);
});

test("the statuses of messages, tickets and carts have their own tones", () => {
  const badge = read("components/dashboard/shared/StatusBadge.tsx");
  for (const status of ["new", "read", "replied", "closed", "open", "answered", "contacted", "recovered"]) {
    assert.match(badge, new RegExp(`\\n  ${status}: "`), status);
  }
});

test("returns chips hold the room of their counts while loading, so nothing shifts", () => {
  assert.match(page("returns"), /reserveCount/);
  assert.match(read("components/dashboard/shared/FilterChips.tsx"), /invisible text-xs tabular-nums/);
});

test("empty review stars are drawn in a readable colour, not a 40% tint", () => {
  assert.doesNotMatch(page("reviews"), /text-muted-foreground\/40/);
});
