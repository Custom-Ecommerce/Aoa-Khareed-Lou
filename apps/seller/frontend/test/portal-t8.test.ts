import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Sprint 16 T8: defects of the portal that were found by hand while walking whole journeys in the browser.

const read = (file: string): string => readFileSync(join(process.cwd(), ...file.split("/")), "utf8").replace(/\r\n/g, "\n");

test("BUG-S16-065: after Go live the Online store page itself says Live, without a reload", () => {
  assert.match(read("components/dashboard/online-store/StoreOverview.tsx"), /<OnboardingChecklist initial=\{readiness\} onGoLive=\{load\} \/>/);
  assert.match(read("components/dashboard/OnboardingChecklist.tsx"), /await load\(\);\n[^\n]*\n\s*await onGoLive\?\.\(\);/);
});
