import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { checklistProgressText } from "../lib/checklist-text";

const read = (file: string): string => readFileSync(join(process.cwd(), ...file.split("/")), "utf8");

test("BUG-S16-007: the go-live card stops asking to finish the steps once all are done", () => {
  assert.equal(checklistProgressText(2, 6), "2 of 6 done. Finish the steps, then go live.");
  assert.equal(checklistProgressText(6, 6), "6 of 6 done. Your store is ready to go live.");
  assert.match(read("components/dashboard/OnboardingChecklist.tsx"), /\{checklistProgressText\(done, required\.length\)\}/);
});
