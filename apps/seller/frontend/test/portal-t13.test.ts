import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

/* Sprint 16 T13. The portal has no component test runner, so these read the source; the page was also looked at in Chrome. */
const root = fileURLToPath(new URL("..", import.meta.url));

test("BUG-S16-118: the search and share previews show the store's real address", () => {
  const tab = readFileSync(join(root, "components/dashboard/settings/SeoTab.tsx"), "utf8");
  assert.match(tab, /const address = storeUrl\(settings\.slug\);/);
  assert.match(tab, /\{address\.replace\(\/\^https\?:\\\/\\\/\/, ""\)\}/);
});

test("BUG-S16-118: no portal screen writes the placeholder domain", () => {
  const files = ["app", "components", "lib"].flatMap((dir) => (readdirSync(join(root, dir), { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f)).map((f) => join(dir, f)));
  assert.ok(files.length > 200);
  assert.deepEqual(files.filter((f) => /markazify/i.test(readFileSync(join(root, f), "utf8"))), []);
});
