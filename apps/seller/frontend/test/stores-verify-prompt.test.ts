import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (file: string): string => readFileSync(join(process.cwd(), ...file.split("/")), "utf8");

test("BUG-S16-006 (checklist 3.1): right after sign-up the stores page asks an unverified seller to verify their email", () => {
  const page = read("app/(dashboard)/stores/page.tsx");
  assert.match(page, /asksToVerify = stores\.length === 0 \? account\?\.emailVerified === false : stores\.some/);
  assert.match(page, /asksToVerify \? <VerifyEmailBanner email=\{user\.email\} \/>/);
});
