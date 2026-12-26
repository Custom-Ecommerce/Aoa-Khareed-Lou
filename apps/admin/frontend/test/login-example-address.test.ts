import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

// Sprint 16 T13.
test("BUG-S16-118: no console screen writes the placeholder domain", () => {
  const files = ["app", "components", "lib"].flatMap((dir) => (fs.readdirSync(path.join(process.cwd(), dir), { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f)).map((f) => path.join(process.cwd(), dir, f)));
  assert.ok(files.length > 100);
  assert.deepEqual(files.filter((f) => /markazify/i.test(fs.readFileSync(f, "utf8"))), []);
});
