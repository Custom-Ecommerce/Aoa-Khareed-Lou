import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

// Sprint 16 T12: the account menu in the console's top bar.
const menu = fs.readFileSync(path.join(process.cwd(), "components", "dashboard", "user-menu.tsx"), "utf8");

test("BUG-S16-112: the initials are a picture, so the button's name is not different from its text", () => {
  assert.match(menu, /aria-label="Account menu"[^\n]*\n\s*<span aria-hidden="true"[^\n]*\{initials\}/);
});

test("BUG-S16-112: every row of the account menu is 44px on a phone", () => {
  assert.equal((menu.match(/flex min-h-11 (?:w-full )?items-center gap-2 rounded-md px-2 md:min-h-9/g) ?? []).length, 5);
  assert.doesNotMatch(menu, /"flex min-h-9/);
});
