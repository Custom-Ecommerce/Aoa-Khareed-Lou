import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { slugDraft, slugify } from "../lib/slug";

const read = (file: string): string => readFileSync(join(process.cwd(), "components", "dashboard", file), "utf8");
/** What the field holds after each key of `text`. */
const typed = (text: string): string => [...text].reduce((value, key) => slugDraft(value + key), "");

test("BUG-S16-012: the web address made from a title keeps the letter under an accent", () => {
  assert.equal(slugify("Café Crème"), "cafe-creme");
  assert.equal(slugify("  Soft -- Shawl! "), "soft-shawl");
  assert.equal(slugify("شال"), "");
});

test("BUG-S16-012: a dash can be typed", () => {
  assert.equal(typed("my-soft-shawl"), "my-soft-shawl");
  assert.equal(typed("My soft  shawl"), "my-soft-shawl");
  assert.equal(slugify(typed("my-soft-")), "my-soft", "leaving the field finishes the address");
  assert.equal(slugDraft("abc-def", 4), "abc-");
});

test("BUG-S16-012: all three forms use the draft while typing", () => {
  for (const file of ["ProductForm.tsx", "PageForm.tsx", "ArticleForm.tsx"]) {
    const source = read(file);
    assert.match(source, /slug: slugDraft\(e\.target\.value/, file);
    assert.doesNotMatch(source, /slug: (articleSlugify|slugify)\(e\.target\.value\)/, file);
    assert.match(source, /onBlur=\{\(\) => set\w+\(\((f|current)\) => \(\{ \.\.\.\1, slug: slugify\(\1\.slug\) \}\)\)\}/, file);
  }
});
