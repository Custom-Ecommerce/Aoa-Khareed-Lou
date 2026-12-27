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

test("BUG-S16-067: the counter reads its product list again after a sale, a refusal and a void, so the stock shown is what is left", () => {
  const counter = read("components/pos/PosCounter.tsx");
  assert.match(counter, /\}, \[query, listRead, storeFetch, storeId\]\);/, "the list is read again when listRead goes up");
  assert.match(counter, /setDone\(answer\.data\);\n\s*readListAgain\(\);/, "after a sale");
  assert.match(counter, /else readListAgain\(\);/, "after a refusal, for example out of stock");
  assert.match(counter, /setRecentOpen\(open\);\n\s*if \(!open\) readListAgain\(\);/, "after Recent sales, where a sale can be voided");
});
