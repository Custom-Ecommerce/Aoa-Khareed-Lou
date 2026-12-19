import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Sprint 15 phase 7B: the admin console shows the platform's name as the owner set it, through one provider, draws the logo mark, and has the Platform name card in
// Settings, Appearance. File-content checks: the layout and the appearance read are server-only.

const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");

test("the root layout reads the name once, titles the pages with it and hands it to the client components", () => {
  const layout = read("app/layout.tsx");
  assert.match(layout, /generateMetadata/);
  assert.match(layout, /<PlatformNameProvider name=\{platform\.name\}>/);
  assert.equal(/default: "AoaKhareedLou/.test(layout), false);
  assert.match(read("lib/platform-theme.ts"), /platformNameOrDefault\(body\?\.data\?\.name\)/);
});

test("the brand lockup takes the name from the provider and draws the logo mark", () => {
  const mark = read("components/shared/brand-mark.tsx");
  assert.match(mark, /usePlatformName\(\)/);
  assert.match(mark, /<LogoMark \/>/);
  assert.equal(/AoaKhareedLou/.test(mark), false);
});

test("the Platform name card is on the Appearance page, owner-gated by the backend, and says what keeps the old name", () => {
  assert.match(read("components/appearance/appearance-view.tsx"), /<PlatformNameSection\b/);
  const card = read("components/appearance/platform-name-section.tsx");
  assert.match(card, /Legal pages, e-mail templates that were already saved and printed documents keep the name they were made with/);
  assert.match(read("components/appearance/appearance-view.tsx"), /Only an owner can change the appearance/);
  assert.match(read("lib/appearance-draft.ts"), /parsePlatformName/);
});
