import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { storeUrl } from "../lib/store-url";

// Sprint 15 phase 8, part B: the online store overview, the theme picker, the domain screen, pages, blog and discounts.

const read = (path: string): string => readFileSync(join(process.cwd(), ...path.split("/")), "utf8").replace(/\r\n/g, "\n");
const page = (name: string): string => read(`app/(dashboard)/s/[storeId]/${name}/page.tsx`);

test("the store overview shows the live address with a copy button, the theme in use, and the readiness of the store from the server", () => {
  const view = read("components/dashboard/online-store/StoreOverview.tsx");
  assert.ok(view.includes("storeUrl(activeStore.slug)"), "the address is the store's own, from the one place that builds it");
  assert.ok(view.includes("CopyButton") && view.includes("Open store"));
  assert.ok(view.includes("/readiness"), "health comes from the readiness answer, not from a guess");
  assert.ok(view.includes("Change theme") && view.includes("themeName"));
  assert.ok(view.includes("OnboardingChecklist"), "a store that is not live gets the go-live checklist");
  assert.equal(/<form[\s>]/.test(view), false);
  assert.equal(view.includes("clay"), false);
});

test("Online store keeps its one draft, no form element, and now opens with the overview and a skeleton instead of loading text", () => {
  const view = read("components/dashboard/online-store/OnlineStoreView.tsx");
  assert.ok(view.includes("<StoreOverview"));
  assert.equal(/<form[\s>]/.test(view), false, "the featured search is the only form");
  assert.ok(view.includes("Skeleton") && !view.includes("Loading your online store…</p>"));
});

test("the theme picker lists the theme in use first and its Fonts card leads to the Appearance tab, where the pairings are", () => {
  const panel = read("components/dashboard/online-store/ThemeTabPanel.tsx");
  assert.ok(panel.includes("Number(b.slug === chosen) - Number(a.slug === chosen)"), "the chosen theme first");
  assert.ok(panel.includes('title="Fonts"') && /onClick=\{onOpenFonts\}>\s*Choose fonts/.test(panel), "a way to the Fonts section");
  assert.equal(/later update|nothing to set here yet/.test(panel), false, "S15 phase 10: font pairings exist, so the card no longer says they are planned");
  assert.match(read("components/dashboard/online-store/OnlineStoreView.tsx"), /onOpenFonts=\{\(\) => \{\s*actedRef\.current = true;\s*setTab\("appearance"\);/);
  assert.ok(panel.includes("THEME_PICTURES"), "real preview pictures");
});

test("the domain screen shows its three steps, a copy button for every DNS name and value, and a clear error above the page", () => {
  const domain = page("domain");
  assert.ok(domain.includes("Steps to connect a domain") && domain.includes("Choose your domain") && domain.includes("Add the records") && domain.includes("Connected"));
  assert.equal((domain.match(/<CopyButton/g) ?? []).length, 2, "name and value");
  assert.ok(domain.includes('<FormAlert tone="error">'));
  assert.equal(domain.includes("clay"), false);
  assert.ok(domain.includes("Yes, disconnect ${state.domain}"), "the destructive confirmation names the domain");
});

test("pages, blog and discounts: a skeleton while loading, an error with a retry, no legacy clay buttons", () => {
  for (const name of ["pages", "blog", "discounts"]) {
    const source = page(name);
    assert.ok(source.includes("TableSkeleton"), name);
    assert.ok(source.includes("onRetry"), name);
    assert.equal(source.includes('variant="clay'), false, name);
  }
});

test("discounts: one Edit button per row and the rest in a row menu, labelled fields with helper text, whole-rupee numeric inputs", () => {
  const source = page("discounts");
  assert.ok(source.includes("RowMenu") && source.includes("aria-label={`Edit ${d.code}`}"));
  assert.ok(source.includes("FormField") && source.includes('inputMode="numeric"'));
  assert.ok(source.includes("Whole rupees"));
});

test("CopyButton tells the seller the value when the browser refuses to copy, and announces the copy politely", () => {
  const source = read("components/dashboard/shared/CopyButton.tsx");
  assert.ok(source.includes("navigator.clipboard.writeText(value)"));
  assert.ok(source.includes("Select and copy it yourself"));
  assert.ok(source.includes('role="status"'));
});

test("the store address never carries a scheme in the middle, whether the root is written with one or without", () => {
  const before = process.env.NEXT_PUBLIC_ROOT_DOMAIN_URL;
  try {
    for (const root of ["localhost:3000", "http://localhost:3000", "http://localhost:3000/"]) {
      process.env.NEXT_PUBLIC_ROOT_DOMAIN_URL = root;
      assert.equal(storeUrl("bilal-basics"), "http://bilal-basics.localhost:3000", root);
    }
    process.env.NEXT_PUBLIC_ROOT_DOMAIN_URL = "https://aoakhareedlou.example";
    assert.equal(storeUrl("shop"), "https://shop.aoakhareedlou.example");
  } finally {
    if (before === undefined) delete process.env.NEXT_PUBLIC_ROOT_DOMAIN_URL;
    else process.env.NEXT_PUBLIC_ROOT_DOMAIN_URL = before;
  }
});

test("the page and article forms: the sticky save bar says why it is off, a delete block of its own names the object, no legacy clay button, the status shows its words", () => {
  for (const [file, kind] of [["components/dashboard/PageForm.tsx", "page"], ["components/dashboard/ArticleForm.tsx", "article"]] as const) {
    const source = read(file);
    assert.ok(source.includes("<SaveBar") && source.includes('disabledReason={values.title.trim() === "" ? "Add a title to save." : null}'), file);
    assert.ok(source.includes(`Delete the ${kind} “\${`) && source.includes(`Delete this ${kind}`), file);
    assert.equal(source.includes('variant="clay"') && source.includes('type="submit"'), false, file);
  }
  assert.ok(read("components/dashboard/PageForm.tsx").includes("Draft (only you can see it)"), "the status trigger shows words, not the stored value");
});
