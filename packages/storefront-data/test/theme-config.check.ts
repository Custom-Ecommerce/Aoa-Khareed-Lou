/*
 * Sprint 7 (S7-B7): the theme contract for a store's theme config, seen from the data layer every theme uses: the style builder takes ONLY a normalised hex and a
 * whitelisted font name, the config a theme reads is validated again and defaulted, and the public schema refuses markup and unsafe links. From
 * packages/storefront-data run:
 *
 *   npx tsx test/theme-config.check.ts        (or: pnpm test, which runs every *.check.ts)
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { STOREFRONT_THEME_CONFIG_DEFAULTS, THEME_FONT_STACKS, storefrontThemeConfigOf, themeStyleVars } from "../src/domain/theme-config";
import { storefrontThemeConfigSchema } from "@markaz/contracts/theme-config";

const HEX_OR_STACK = (value: string) => /^#[0-9a-f]{6}$/.test(value) || Object.values(THEME_FONT_STACKS).includes(value);

// ---- the style builder rejects anything that is not a normalised hex
const rejected = ["#FFF", "#fff", "#ABCDEF", "red", "rgb(1,2,3)", "url(https://evil.test/x)", "expression(alert(1))", "var(--x)", "#abcdef;", "#abcdef}", "#abcdef\n", " #abcdef", "#abcdef ", "", null, undefined, 1, {}, ["#abcdef"], "#abcdeg", "#abcde", "#abcdef0"];
for (const value of rejected) assert.deepEqual(themeStyleVars({ primaryColor: value, accentColor: value }), {}, "colour " + JSON.stringify(value));
for (const value of ["Arial", "serif;x", "url(x)", "constructor", "toString", "", null, 3]) assert.deepEqual(themeStyleVars({ fontFamily: value }), {}, "font " + JSON.stringify(value));

// ---- and what it does build is only hex values and the fixed stacks, under custom property names
for (const family of ["theme", "system", "serif", "rounded", "mono"]) {
  const vars = themeStyleVars({ primaryColor: "#0a0b0c", accentColor: "#aabbcc", fontFamily: family });
  for (const [name, value] of Object.entries(vars)) {
    assert.ok(name.startsWith("--"), name);
    assert.ok(HEX_OR_STACK(value), name + " = " + value);
  }
}
assert.equal(themeStyleVars({ fontFamily: "theme" })["--custom-sans"], undefined, "theme: the theme's own fonts stay");

// ---- what a theme reads: validated again and defaulted
assert.deepEqual(storefrontThemeConfigOf(null), STOREFRONT_THEME_CONFIG_DEFAULTS);
assert.deepEqual(storefrontThemeConfigOf({}), STOREFRONT_THEME_CONFIG_DEFAULTS, "a theme demo has none");
assert.deepEqual(storefrontThemeConfigOf({ themeConfig: "nope" }), STOREFRONT_THEME_CONFIG_DEFAULTS);
const valid = { ...STOREFRONT_THEME_CONFIG_DEFAULTS, primaryColor: "#123456", heroTitle: "Eid sale", heroCtaLink: "/products" };
assert.deepEqual(storefrontThemeConfigOf({ themeConfig: valid }), valid);
for (const bad of [{ primaryColor: "red" }, { heroTitle: "<b>x</b>" }, { heroSubtitle: "a>b" }, { heroCtaLink: "javascript:alert(1)" }, { heroCtaLink: "//evil.test" }, { heroCtaLink: "http://x.com" }, { heroTitle: "x".repeat(81) }, { fontFamily: "Arial" }, { showBlog: "yes" }]) {
  assert.deepEqual(storefrontThemeConfigOf({ themeConfig: { ...valid, ...bad } }), STOREFRONT_THEME_CONFIG_DEFAULTS, JSON.stringify(bad));
  assert.equal(storefrontThemeConfigSchema.safeParse({ ...valid, ...bad }).success, false, JSON.stringify(bad));
}

// ---- a store 404 is rendered in the browser, where an inline script never runs: the theme scope must also be applied from React
const components = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "apps", "storefront", "components");
const scope = readFileSync(join(components, "theme-scope.tsx"), "utf8");
// S11-B10: since S11-B3 the fallback also carries the resolved light or dark mode.
assert.match(scope, /<ThemeScopeApply slug=\{slug\} classes=\{classes\} mode=\{mode\} \/>/, "ThemeScope also applies the scope (and the mode) from React");
const apply = readFileSync(join(components, "theme-scope-apply.tsx"), "utf8");
assert.match(apply, /^"use client";/, "the fallback runs in the browser");
assert.match(apply, /setAttribute\("data-theme", slug\)/, "it sets the attribute the theme styles are scoped to");

// ---- S15 phase 10: the font pairing. A forged or unknown id reads as the theme's own fonts and never voids the rest of the config a theme gets.
for (const forged of ["comic-sans", "x;}html{display:none", 9, null]) {
  const config = storefrontThemeConfigOf({ themeConfig: { ...valid, accentPreset: "rose", fontPairing: forged } });
  assert.equal(config.fontPairing, "default", JSON.stringify(forged));
  assert.equal(config.accentPreset, "rose", "the rest of the config survives " + JSON.stringify(forged));
}
assert.equal(storefrontThemeConfigOf({ themeConfig: { ...valid, fontPairing: "nunito" } }).fontPairing, "nunito");
assert.equal(storefrontThemeConfigOf({ themeConfig: valid }).fontPairing, "default", "an older backend sends no pairing");

// ---- the store page puts the pairing stylesheet in the same <style> as the accent (ThemeScope, before the content), built only from the fixed tables; the
// storefront's own API schema keeps the field, and nothing anywhere preloads a store font file.
const storefront = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "apps", "storefront");
const tenantLayout = readFileSync(join(storefront, "app", "(store)", "tenant", "[tenantKey]", "layout.tsx"), "utf8");
assert.match(tenantLayout, /storeFontPairingCss\(effectiveTheme\.slug, store\.themeConfig\)/, "the rendered theme decides the pairing");
assert.match(tenantLayout, /<ThemeScope slug=\{effectiveTheme\.slug\} mode=\{colorMode\} css=\{appearanceCss\} \/>/);
assert.match(readFileSync(join(storefront, "lib", "api", "schemas.ts"), "utf8"), /fontPairing: z\.enum\(STORE_FONT_PAIRING_IDS\)\.catch\("default"\)/);
assert.equal(/store-fonts[^"']*["'][^>]*rel=["']preload|rel=["']preload["'][^>]*store-fonts/.test(tenantLayout), false, "no preload of a store font");
// Part D found this one in a real browser: on a store host the middleware rewrote /store-fonts/v1/*.woff2 into the store's pages (404), so the font files must be
// outside its matcher, like the other static folders.
{
  const middleware = readFileSync(join(storefront, "middleware.ts"), "utf8");
  const matcher = /matcher:\s*\[\s*(?:\/\/[^\n]*\n\s*)*'([^']+)'/.exec(middleware)?.[1] ?? "";
  assert.match(matcher, /\(\?!/, "the matcher is a negative lookahead");
  const excluded = new RegExp("^" + matcher.replace(/\\\\/g, "\\").replace(/^\//, "\\/") + "$");
  assert.equal(excluded.test("/themes/stiletto.webp"), false, "the regex reads the source's escapes");
  assert.equal(excluded.test("/store-fonts/v1/oswald-latin-wght-normal.woff2"), false, "a store font file never reaches the host rules");
  assert.equal(excluded.test("/products/a-watch"), true, "a store page still does");
}

console.log("theme-config checks passed");
