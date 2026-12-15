import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Sprint 15 phase 7B: the seller portal shows the platform's name as the owner set it (admin console, Settings, Appearance, Platform name), through one provider,
// and draws the logo mark instead of a letter tile. These are file-content checks: the layout and the appearance read are server-only.

const ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8");

test("the root layout reads the name once, titles the pages with it and hands it to the client components", () => {
  const layout = read("app/layout.tsx");
  assert.match(layout, /generateMetadata/);
  assert.match(layout, /loadPlatformAppearance/);
  assert.match(layout, /<PlatformNameProvider name=\{platform\.name\}>/);
  assert.equal(/title: \{ default: "AoaKhareedLou/.test(layout), false, "no fixed copy of the name in the title");
});

test("the appearance read carries the name, validated, with the built-in name as the fallback", () => {
  const source = read("lib/platform-theme.ts");
  assert.match(source, /platformNameOrDefault\(body\?\.data\?\.name\)/);
  assert.match(source, /name: PLATFORM_NAME_DEFAULT/);
});

test("the brand lockup takes the name from the provider and draws the logo mark; the sidebar's icon mode draws the mark too", () => {
  const mark = read("components/shared/BrandMark.tsx");
  assert.match(mark, /usePlatformName\(\)/);
  assert.match(mark, /<LogoMark \/>/);
  assert.match(mark, /aria-label=\{`\$\{name\} Home`\}/);
  assert.equal(/AoaKhareedLou/.test(mark.replace(/\/\*[\s\S]*?\*\//g, "")), false);
  const logo = read("components/shared/LogoMark.tsx");
  assert.match(logo, /LOGO_MARK_PATH, LOGO_TILE_TRANSFORM \} from "@markaz\/contracts\/brand"/);
  const sidebar = read("components/dashboard/DashboardSidebar.tsx");
  assert.match(sidebar, /<LogoMark \/>/);
  assert.equal(/>\s*M\s*</.test(sidebar), false, "the letter tile is gone");
});
