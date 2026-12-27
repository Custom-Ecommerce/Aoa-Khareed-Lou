import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { noSeatText } from "../lib/team-view";

const read = (file: string): string => readFileSync(join(process.cwd(), ...file.split("/")), "utf8");

test("BUG-S16-010: a plan without team seats does not say its seats are all in use", () => {
  assert.equal(noSeatText({ used: 0, limit: 0 }), "Your plan has no team seats.");
  assert.equal(noSeatText({ used: 3, limit: 3 }), "All seats of your plan are in use.");
  assert.match(read("app/(dashboard)/s/[storeId]/team/page.tsx"), /\{noSeatText\(data\.seats\)\}/);
});
