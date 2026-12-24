import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Sprint 16 T4: small defects of the seller portal that were found by hand in the browser.

const read = (file: string): string => readFileSync(join(process.cwd(), ...file.split("/")), "utf8").replace(/\r\n/g, "\n");

test("BUG-S16-014: the product form checks a picture before it is sent, with the media library's own words", () => {
  const form = read("components/dashboard/ProductForm.tsx");
  const upload = form.slice(form.indexOf("async function handleImageUpload"), form.indexOf("function removeImage"));
  assert.ok(upload.indexOf("uploadProblem(file)") > 0);
  assert.ok(upload.indexOf("uploadProblem(file)") < upload.indexOf("storeFetch("), "before the upload");
});
