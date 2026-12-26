import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

/*
 * Sprint 16 T12 (accessibility). The portal has no component test runner, so these read the source; every page was also checked with axe in Chrome.
 */
const root = fileURLToPath(new URL("..", import.meta.url));
const source = (file: string): string => readFileSync(join(root, file), "utf8").replace(/\r\n/g, "\n");
const STORE = "app/(dashboard)/s/[storeId]/";

test("BUG-S16-096: the hidden file box of the media library has a name", () => {
  const input = /<input ref=\{fileInput\}[^>]*id="media-upload"[^>]*/.exec(source("components/dashboard/media/MediaLibrary.tsx"))?.[0] ?? "";
  assert.match(input, /aria-label="[^"]+"/);
});

test("BUG-S16-097: a table that scrolls in its own box can be reached and scrolled with the keyboard", () => {
  const table = source("components/dashboard/shared/DataTable.tsx");
  assert.match(table, /containerProps=\{stickyHeader \? \{ tabIndex: 0, role: "region", "aria-label": caption \} : undefined\}/);
  assert.match(source("components/ui/table.tsx"), /\{\.\.\.containerProps\}/);
});

test("BUG-S16-098: no table column has an empty header", () => {
  const files = ["app", "components"].flatMap((dir) => (readdirSync(join(root, dir), { recursive: true }) as string[]).filter((f) => f.endsWith(".tsx")).map((f) => join(dir, f)));
  assert.ok(files.length > 100);
  assert.deepEqual(files.filter((f) => /header: (""|'')/.test(source(f))), []);
});

test("BUG-S16-099: the print page and the receipt page have a main heading that is not printed", () => {
  assert.match(source(STORE + "orders/print/page.tsx"), /<h1 className="ps-no-print sr-only">/);
  assert.match(source(STORE + "orders/print/page.tsx"), /<ErrorState headingLevel=\{2\}/, "the message right under the h1 is an h2");
  assert.match(source(STORE + "pos/receipts/[saleId]/page.tsx"), /<h1 className="pr-no-print sr-only">/);
});

test("BUG-S16-100: the touch area of a switch is at least 44 px high", () => {
  const css = source("components/ui/switch.tsx");
  const height = Number(/data-\[size=default\]:h-\[([\d.]+)px\]/.exec(css)?.[1]);
  const extra = Number(/after:-inset-y-([\d.]+)/.exec(css)?.[1]) * 4 * 2;
  assert.ok(height + extra >= 44, `${height + extra} px`);
});

test("BUG-S16-102: the desktop side menu is a navigation landmark, and the store switcher is called what it shows", () => {
  assert.match(source("components/ui/sidebar.tsx"), /data-slot="sidebar-container"\n\s*role="navigation"\n\s*aria-label="Main menu"/);
  const switcher = source("components/dashboard/StoreSwitcher.tsx");
  assert.match(switcher, /aria-label=\{`Switch store, now in \$\{activeStore\.name\} \$\{storeLine\}`\}/);
  assert.match(switcher, /\{storeLine\}\n/);
});

test("BUG-S16-113: the notifications panel is a dialog, so it has a name", () => {
  assert.match(source("components/dashboard/AlertBell.tsx"), /<PopoverContent aria-label="Notifications"/);
});

test("BUG-S16-114: the small controls inside open panels are 44px on a phone", () => {
  for (const file of ["dialog", "sheet"]) assert.match(source("components/ui/" + file + ".tsx"), /className="absolute top-\d right-\d after:absolute after:-inset-2\.5"/, file + ": the 28px close button takes touches 10px around it");
  assert.match(source("components/dashboard/AlertBell.tsx"), /className="min-h-11 md:min-h-9" onClick=\{markAllRead\}/);
  // The select sets its own height by data-size, which wins over a plain h-11.
  assert.match(source("app/(dashboard)/s/[storeId]/discounts/page.tsx"), /<SelectTrigger \{\.\.\.aria\} className="min-h-11 w-full md:min-h-9"/);
});
