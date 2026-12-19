import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { storeSettingsUpdateSchema } from "@markaz/contracts";
import { THEME_FONT_PAIRINGS } from "@markaz/contracts/store-fonts";
import { draftFromSettings, draftPatch, fontCards, fontPairingNotice, readSampleProduct, shownFontPairing, tabOfField, type OnlineStoreDraft } from "../lib/online-store-form";

// S15 phase 10: the Fonts section of the Online store page. Pure logic, then source guards of the component (this runner has no DOM, like the other portal tests).

const empty = (): OnlineStoreDraft => draftFromSettings({ themeConfig: undefined, content: undefined });
const component = (): string => readFileSync(join(process.cwd(), "components", "dashboard", "online-store", "FontsSection.tsx"), "utf8");

test("a store that never chose reads default; a saved pairing is read back; anything else reads default", () => {
  assert.equal(empty().fontPairing, "default");
  assert.equal(draftFromSettings({ themeConfig: { fontPairing: "lora-karla" } as never, content: undefined }).fontPairing, "lora-karla");
  for (const value of ["comic-sans", 3, null, "<b>"]) assert.equal(draftFromSettings({ themeConfig: { fontPairing: value } as never, content: undefined }).fontPairing, "default", String(value));
});

test("choosing a pairing saves only that field, in the themeConfig group, and the server schema accepts it; choosing back is a change too", () => {
  const saved = empty();
  const body = draftPatch(saved, { ...saved, fontPairing: "oswald-inter" })!;
  assert.deepEqual(body, { themeConfig: { fontPairing: "oswald-inter" } });
  assert.equal(storeSettingsUpdateSchema.safeParse(body).success, true);
  const chosen = { ...saved, fontPairing: "oswald-inter" as const };
  assert.deepEqual(draftPatch(chosen, { ...chosen, fontPairing: "default" }), { themeConfig: { fontPairing: "default" } }, "Use theme default");
  assert.equal(draftPatch(chosen, { ...chosen }), null);
  assert.equal(tabOfField("themeConfig.fontPairing"), "appearance", "a refused pairing opens the Appearance tab");
});

test("the cards are the theme's own list, default first; the selected card is the drawn pairing (one the theme does not offer shows the theme default)", () => {
  for (const [slug, setup] of Object.entries(THEME_FONT_PAIRINGS)) {
    assert.deepEqual(fontCards(slug).map((card) => card.id), [...setup.offers], slug);
    // lib/store-own-fonts.ts calls next/font, which only runs inside Next: read as text.
    assert.match(readFileSync(join(process.cwd(), "lib", "store-own-fonts.ts"), "utf8"), new RegExp("\\n  " + slug + ": \\{ className: "), slug + " has its own faces for the default card");
  }
  assert.equal(shownFontPairing("milli", "lora-karla"), "lora-karla");
  assert.equal(shownFontPairing("rang", "lora-karla"), "default");
});

test("after a theme switch the section says that the saved pairing is not offered and the theme's own fonts are shown; no notice otherwise", () => {
  const notice = fontPairingNotice("rang", "Rang", "oswald-inter");
  assert.equal(notice, "Your font pairing Oswald and Inter is not offered by Rang, so your store uses Rang's own fonts. Choose one of its pairings below.");
  assert.equal(fontPairingNotice("stiletto", "Stiletto", "oswald-inter"), null);
  assert.equal(fontPairingNotice("rang", "Rang", "default"), null);
});

test("the sample product is the store's first product (whole rupees), or null so the neutral words are used", () => {
  assert.deepEqual(readSampleProduct({ docs: [{ title: " Lawn suit ", minPrice: 4500 }] }), { title: "Lawn suit", price: 4500 });
  assert.deepEqual(readSampleProduct({ docs: [{ title: "Shoes", price: 2999.6 }] }), { title: "Shoes", price: 3000 });
  assert.deepEqual(readSampleProduct({ docs: [{ title: "No price" }] }), { title: "No price", price: null });
  for (const body of [null, {}, { docs: [] }, { docs: [{ title: "" }] }, { docs: [{ minPrice: 5 }] }]) assert.equal(readSampleProduct(body), null, JSON.stringify(body));
});

test("the component: a real radio group (arrow keys), 44 px targets, visible focus, Use theme default, live samples in the seller's own words, no raw markup", () => {
  const source = component();
  assert.match(source, /<fieldset[^>]*>\s*<legend className="sr-only">Font pairing<\/legend>/, "a named group");
  assert.match(source, /type="radio" name="font-pairing"/, "native radios: arrow keys move between the cards, Tab enters and leaves the group");
  assert.match(source, /has-\[:focus-visible\]:outline-2/, "the focused card shows a ring");
  assert.match(source, /min-h-11/, "44 px targets");
  assert.match(source, /Use theme default/);
  assert.match(source, /choose\("default"\);\s*document\.getElementById\("font-pairing-default"\)\?\.focus\(\);/, "the button goes away, so focus moves to the card it chose");
  assert.match(source, /draft\.fontPairing !== "default" \? \(/, "also offered for a pairing the theme does not have, where the default card already shows as chosen");
  assert.match(source, /aria-describedby=\{inputId \+ "-about"\}/, "each card's sentence describes its radio");
  assert.match(source, /formatRs\(sample\.price\)/, "the price is the portal's Rs. format");
  assert.match(source, /dir="auto"/, "Urdu store names and product titles read right to left");
  assert.match(source, /storeFontSampleCss\(theme\)/, "the samples use the theme's own pairing faces");
  assert.equal(/dangerouslySetInnerHTML|innerHTML|cssText/.test(source), false);
  assert.match(source, /<Skeleton/, "a loading state for the sample product");
  assert.match(source, /fontPairingNotice\(theme, themeName, savedPairing\)/, "the theme-switch notice reads the SAVED pairing");
  assert.match(source, /if \(deviceFont\) changeLook\(\{ fontFamily: "theme" \}\)/, "choosing a pairing turns a device font off");
  assert.match(source, /motion-reduce:transition-none/);
});

test("the Appearance tab shows the Fonts section and the page drops an unsaved pairing the new theme does not offer when the theme changes", () => {
  const tab = readFileSync(join(process.cwd(), "components", "dashboard", "online-store", "AppearanceTab.tsx"), "utf8");
  assert.match(tab, /<FontsSection /);
  assert.equal(/<SectionCard title="Font">/.test(tab), false, "the old single select lives inside the Fonts section now");
  const view = readFileSync(join(process.cwd(), "components", "dashboard", "online-store", "OnlineStoreView.tsx"), "utf8");
  assert.match(view, /!isFontPairingOffered\(slug, rebased\.fontPairing\)/);
  assert.match(view, /savedPairing=\{saved\?\.fontPairing \?\? "default"\}/);
});

test("keyboard focus is never lost: after Save, Discard or a theme choice it goes to the open tab's content when the pressed button is gone or disabled", () => {
  const view = readFileSync(join(process.cwd(), "components", "dashboard", "online-store", "OnlineStoreView.tsx"), "utf8");
  assert.equal((view.match(/actedRef\.current = true;/g) ?? []).length, 4, "save, discard, choose a theme, choose fonts");
  assert.match(view, /at === document\.body \|\| \(at instanceof HTMLButtonElement && at\.disabled\)\) panelRef\.current\?\.focus/, "only when focus has nowhere to be");
  assert.match(view, /ref=\{panelRef\}\s*tabIndex=\{-1\}\s*role="region"/);
  assert.match(view, /focus-visible:outline-2/, "and it is visible there");
  assert.equal(/className="[^"]*outline-none[^"]*focus-visible:outline-2/.test(view), false, "outline-none would also cancel the ring");
  assert.match(readFileSync(join(process.cwd(), "app", "globals.css"), "utf8"), /scroll-padding-top: 6\.5rem;/, "the sticky header never covers the control Tab scrolls to");
});
