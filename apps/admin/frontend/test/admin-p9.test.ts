import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { NAV_GROUPS, breadcrumbFor, capabilityFor } from "../components/dashboard/nav-config";
import { SETTINGS_HUB, visibleHubGroups } from "../lib/settings-hub";
import { changeText, changedFields } from "../lib/site-content";
import { toneOf } from "../lib/status";

/** Sprint 15 phase 9 part C: the admin console shell, Settings landing, Site content publish diff, Subscriptions, Contact inbox. */
const read = (file: string): string => fs.readFileSync(path.join(process.cwd(), ...file.split("/")), "utf8").replace(/\r\n/g, "\n");

test("the breadcrumb: the page you are on last and unlinked, its parent linked", () => {
  assert.deepEqual(breadcrumbFor("/"), [{ label: "Overview", href: null }]);
  assert.deepEqual(breadcrumbFor("/settings/appearance"), [
    { label: "Settings", href: "/settings" },
    { label: "Appearance", href: null },
  ]);
  assert.deepEqual(breadcrumbFor("/platform-banner"), [
    { label: "Settings", href: "/settings" },
    { label: "Platform banner", href: null },
  ]);
  assert.deepEqual(breadcrumbFor("/subscription-payments"), [
    { label: "Subscriptions", href: "/subscriptions" },
    { label: "Subscription payments", href: null },
  ]);
  assert.deepEqual(breadcrumbFor("/stores/abc"), [
    { label: "Stores", href: "/stores" },
    { label: "Store", href: null },
  ]);
  assert.deepEqual(breadcrumbFor("/site-content/hero"), [
    { label: "Site content", href: "/site-content" },
    { label: "Section", href: null },
  ]);
  assert.deepEqual(breadcrumbFor("/account"), [{ label: "Account", href: null }]);
  assert.deepEqual(breadcrumbFor("/nowhere"), [{ label: "Console", href: null }]);
});

test("every page's capability comes from its navigation entry; the account page needs none", () => {
  for (const item of NAV_GROUPS.flatMap((group) => group.items)) assert.equal(capabilityFor(item.href), item.capability ?? null, item.href);
  assert.equal(capabilityFor("/settings/appearance"), "settings.read");
  assert.equal(capabilityFor("/stores/abc"), "stores.read");
  assert.equal(capabilityFor("/account"), null);
});

test("the shell: one h1 per page (the title), the top bar is a breadcrumb, the gate shows a no-permission page", () => {
  const header = read("components/dashboard/header.tsx");
  assert.doesNotMatch(header, /<h1/);
  assert.match(header, /<nav aria-label="Breadcrumb"/);
  assert.match(header, /aria-current="page"/);
  assert.match(header, /size-11 md:hidden/, "the menu button is 44 px on a phone");
  assert.match(read("components/layout/PageContainer.tsx"), /<h1 className="font-heading/);
  assert.match(read("components/ui/card.tsx"), /<h2 className=\{cn\("font-heading/);
  const layout = read("app/(dashboard)/layout.tsx");
  assert.match(layout, /<CapabilitiesProvider capabilities=\{session\.capabilities\}>/);
  assert.match(layout, /<CapabilityGate>\{children\}<\/CapabilityGate>/);
  const gate = read("components/dashboard/capabilities.tsx");
  assert.match(gate, /needed !== null && capabilities !== null && !capabilities\.includes\(needed\)\) return <NoPermission \/>/);
  assert.match(read("components/shared/no-permission.tsx"), /ask an owner to change your level/);
});

test("no console page keeps its title as an h2", () => {
  const dir = path.join(process.cwd(), "components");
  const files = fs.readdirSync(dir, { recursive: true }).map(String).filter((file) => file.endsWith(".tsx"));
  for (const file of files) {
    const source = fs.readFileSync(path.join(dir, file), "utf8");
    assert.doesNotMatch(source, /<h2 className="font-heading[^"]*text-2xl font-bold/, file);
  }
});

test("the sidebar groups are named for screen readers, in sentence case, rows 44 px on a phone", () => {
  const sidebar = read("components/dashboard/sidebar.tsx");
  assert.match(sidebar, /role="group" aria-labelledby=\{"nav-group-" \+ group\.label\}/);
  assert.doesNotMatch(sidebar, /uppercase/);
  assert.match(sidebar, /h-11 w-full[^"]*md:h-9/);
});

test("console inputs, selects and top-bar buttons are 44 px on a phone", () => {
  for (const file of ["components/ui/input.tsx", "components/ui/select.tsx"]) assert.match(read(file), /h-11 w-full rounded-lg border border-input md:h-9/, file);
  assert.match(read("components/shared/theme-toggle.tsx"), /size-11 md:size-9/);
  assert.match(read("components/dashboard/user-menu.tsx"), /size-11 md:size-9/);
});

test("the Settings landing links to the six settings pages, each with the capability of its page", () => {
  const cards = SETTINGS_HUB.flatMap((group) => group.cards);
  assert.deepEqual(cards.map((card) => card.key).sort(), ["appearance", "banner", "commission", "plans", "retention", "users"]);
  const nav = new Map(NAV_GROUPS.flatMap((group) => group.items).map((item) => [item.href, item.capability]));
  for (const card of cards) assert.equal(card.capability, nav.get(card.href), card.href);
});

test("a level sees only the cards it can open; an empty group disappears", () => {
  assert.equal(visibleHubGroups(null).length, 3);
  const support = visibleHubGroups(["settings.read"]);
  assert.deepEqual(support.flatMap((group) => group.cards.map((card) => card.key)), ["appearance", "banner"]);
  assert.deepEqual(visibleHubGroups([]), []);
  assert.match(read("components/settings/settings-view.tsx"), /<SettingsHub \/>/);
});

test("publish diff: changed leaves only, labelled with the section's field names, as short text", () => {
  const live = { tagline: { en: "Sell online", ur: "" }, logo: null };
  const draft = { tagline: { en: "Sell online today", ur: "" }, logo: null };
  const changes = changedFields("settings", live, draft);
  assert.equal(changes.length, 1);
  assert.equal(changes[0].path, "tagline.en");
  assert.equal(changes[0].label, "Tagline (English)");
  assert.equal(changes[0].before, "Sell online");
  assert.equal(changes[0].after, "Sell online today");
  assert.deepEqual(changedFields("settings", live, live), []);
  // Nothing live yet: every filled field is a change from empty.
  const first = changedFields("settings", null, draft);
  assert.deepEqual(first.map((change) => change.before), ["(empty)"]);
});

test("publish diff text: empty, yes/no, numbers, long text cut, never markup", () => {
  assert.equal(changeText(""), "(empty)");
  assert.equal(changeText(null), "(empty)");
  assert.equal(changeText(true), "Yes");
  assert.equal(changeText(1500), "1,500");
  assert.equal(changeText("a\n\n b"), "a b");
  assert.equal(changeText("x".repeat(200)).length, 120);
});

test("the publish confirmation shows the diff and the list shows where the site stands", () => {
  const editor = read("components/site-content/section-editor.tsx");
  assert.match(editor, /changedFields\(view\.key, view\.published, view\.content\)/);
  assert.match(editor, /data-slot="publish-diff"/);
  assert.match(editor, /<del /);
  assert.doesNotMatch(editor, /dangerouslySetInnerHTML/);
  const list = read("components/site-content/sections-view.tsx");
  assert.match(list, /data-slot="state-tally"/);
  assert.match(list, /usePlatformName\(\)/);
  assert.doesNotMatch(list, /AoaKhareedLou/);
});

test("plans and payments link to each other, only for a level that can open both", () => {
  const nav = read("components/shared/sub-nav.tsx");
  assert.match(nav, /if \(visible\.length < 2\) return null;/);
  assert.match(nav, /aria-current=\{current \? "page" : undefined\}/);
  assert.match(read("components/subscriptions/subscriptions-view.tsx"), /<SubNav label="Subscriptions" items=\{SUBSCRIPTION_PAGES\} \/>/);
  assert.match(read("components/subscription-payments/payments-view.tsx"), /<SubNav label="Subscriptions" items=\{SUBSCRIPTION_PAGES\} \/>/);
});

test("the contact inbox: chips, the whole card opens the message, status colours, reply from your own mail app", () => {
  const view = read("components/support/contact-view.tsx");
  assert.match(view, /<FilterChips/);
  assert.doesNotMatch(view, /<Select/);
  assert.doesNotMatch(view, /Open message\n/);
  assert.match(view, /<StatusBadge status=\{message\.status\}/);
  assert.match(view, /href=\{"mailto:"/);
  assert.equal(toneOf("new"), "warning");
  assert.equal(toneOf("replied"), "success");
  const chips = read("components/shared/filter-chips.tsx");
  assert.match(chips, /aria-pressed=\{on\}/);
  assert.match(chips, /min-h-11/);
});

test("the overview: honest empty states and the live platform name", () => {
  const overview = read("components/overview/overview-view.tsx");
  assert.match(overview, /data-slot="kpi-empty"/);
  assert.match(overview, /No seller accounts yet\./);
  assert.doesNotMatch(overview, /AoaKhareedLou/);
});

test("buttons are 44 px on phones in every size, compact from 768 px up; the sign-in page has a readable notice and 44 px controls", () => {
  const button = read("components/ui/button.tsx");
  assert.match(button, /default: "h-11 px-4 md:h-9"/);
  assert.match(button, /sm: "h-11 px-3 text-xs md:h-8"/);
  assert.match(button, /icon: "size-11 md:size-9"/);
  const form = read("components/auth/login-form.tsx");
  assert.doesNotMatch(form, /bg-warning\/10[^"]*text-warning-foreground/, "warning-foreground is for a solid warning fill, not a 10% tint");
  assert.doesNotMatch(form, /uppercase tracking-widest/);
  assert.match(form, /grid size-11 -translate-y-1\/2 place-items-center/);
  assert.match(read("app/(auth)/login/page.tsx"), /inline-flex min-h-11 items-center[^"]*">\n\s+Forgot your password\?/);
});

test("matrix fixes: skeletons as tall as what they stand for (Sync, Commission), 44 px links on phones, no all-caps labels on Sync", () => {
  const sync = read("components/sync/sync-view.tsx");
  assert.match(sync, /<Skeleton className="h-56 sm:h-44" \/>/);
  assert.equal((sync.match(/<Skeleton className="h-28" \/>/g) ?? []).length, 3);
  assert.doesNotMatch(sync, /uppercase tracking-wider/);
  assert.match(read("components/commission/rates-panel.tsx"), /<Skeleton className="h-52 sm:h-44" \/>/);
  assert.match(read("components/stores/stores-view.tsx"), /className="block truncate py-3 font-medium text-primary-ink[^"]*md:py-0"/);
  assert.match(read("components/sellers/sellers-view.tsx"), /className="block truncate py-3 text-primary-ink[^"]*md:py-0"/);
  assert.match(read("components/stores/store-detail-view.tsx"), /inline-flex min-h-11 w-fit items-center[^"]*md:min-h-9/);
  assert.match(read("components/shared/brand-mark.tsx"), /"flex min-h-11 items-center gap-2[^"]*md:min-h-9 /);
  assert.match(read("components/auth/password-flow-form.tsx"), /<Link href="\/login" className="inline-flex min-h-11 items-center/);
});

test("the list skeleton is about as tall as the empty state, and commission store links are 44 px on phones", () => {
  assert.match(read("components/shared/data-table.tsx"), /const SKELETON_ROWS = 4;/);
  assert.match(read("components/commission/rates-panel.tsx"), /className="block max-w-56 truncate py-3 text-primary-ink[^"]*md:py-0"/);
});
