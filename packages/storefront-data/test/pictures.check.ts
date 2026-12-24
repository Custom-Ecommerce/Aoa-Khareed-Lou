/*
 * BUG-S16-079: Milli, Rang and Noor (and four places in Stiletto) loaded the seller's original upload everywhere, also for a 56 px thumbnail on a phone.
 * Run: npx tsx test/pictures.check.ts
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { pictureAt, pictureSources, pictureSrcSet } from "../src/domain/picture";

const photo = "https://res.cloudinary.com/shop/image/upload/v1766/stores/a1/photo.jpg";
assert.equal(pictureAt(photo, 400), "https://res.cloudinary.com/shop/image/upload/c_limit,f_auto,q_auto,w_400/v1766/stores/a1/photo.jpg");
assert.equal(pictureAt(pictureAt(photo, 400), 1200), pictureAt(photo, 400), "a sized address is not sized again");
assert.equal(pictureSrcSet(pictureAt(photo, 400)), undefined);
assert.match(pictureSrcSet(photo) ?? "", /w_400\/v1766\/stores\/a1\/photo\.jpg 400w, .*w_2400\/v1766\/stores\/a1\/photo\.jpg 2400w$/);
assert.ok(pictureAt("https://res.cloudinary.com/shop/image/upload/my_shop/a_1.jpg", 400).includes("/w_400/") === false);
assert.ok(pictureAt("https://res.cloudinary.com/shop/image/upload/v12/my_shop/a_1.jpg", 400).includes("w_400/v12/my_shop/a_1.jpg"), "a folder with a line in its name is not a size");
for (const other of ["https://localhost:4100/s16/a1/x.webp", "/theme-assets/a-800.webp", "https://res.cloudinary.com/shop/video/upload/v1/a.mp4"]) {
  assert.equal(pictureAt(other, 400), other);
  assert.deepEqual(pictureSources(other, "100vw"), { src: other });
}
assert.deepEqual(Object.keys(pictureSources(photo, "50vw")), ["src", "srcSet", "sizes"]);

// Every <img> of a theme goes through a helper. The films' posters belong to the Theme Lab, not to a seller.
const root = join(process.cwd(), "..", "..");
const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith(".tsx") ? [join(dir, e.name)] : []));
const plain: string[] = [];
for (const dir of ["themes/milli/src", "themes/rang/src", "themes/noor/src", "themes/stiletto/src", "packages/storefront-data/src"]) {
  for (const file of files(join(root, dir))) {
    for (const tag of readFileSync(file, "utf8").match(/<img\b[\s\S]*?\/>/g) ?? []) {
      if (!/srcSet=\{srcSetOf|pictureSources\(|pictureAt\(|src=\{smallOf\(|media\.posterUrl/.test(tag)) plain.push(file.slice(root.length + 1) + ": " + tag.slice(0, 70));
    }
  }
}
assert.deepEqual(plain, [], "these pictures load the seller's original file");
for (const theme of ["milli", "rang", "noor"]) {
  assert.match(readFileSync(join(root, "themes", theme, "src/lib/assets.ts"), "utf8"), /pictureSrcSet\(url\)[\s\S]*pictureAt\(url, 400\)/, theme);
}
// BUG-S16-082: the big picture at the top is what a shopper waits for, so every theme asks the browser to load it first.
for (const hero of ["milli/src/components/hero.tsx", "rang/src/components/hero.tsx", "noor/src/components/hero.tsx", "stiletto/src/components/hero/Hero.tsx"]) {
  const tag = readFileSync(join(root, "themes", hero), "utf8").match(/<img\b[^>]*HERO_SIZES[^>]*>/)?.[0] ?? "";
  assert.match(tag, /fetchPriority="high"/, hero);
}
console.log("pictures checks passed");
