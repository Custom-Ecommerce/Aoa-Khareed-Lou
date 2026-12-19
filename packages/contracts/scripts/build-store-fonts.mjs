// Sprint 15 phase 10: puts a copy of every storefront font file (with its licence) into each app that draws or samples a store pairing, under
// public/store-fonts/v1/: the storefront (live stores), the Theme Lab (every theme x pairing) and the seller portal (the Fonts cards).
// Run: pnpm --filter @markaz/contracts build:store-fonts. test/store-fonts.test.ts fails when a copy is missing or differs.
import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STORE_FONT_FAMILIES, STORE_FONT_PUBLIC_PATH } from '../src/store-fonts.ts';

const here = dirname(fileURLToPath(import.meta.url));
const pkg = join(here, '..');
const repo = join(pkg, '..', '..');

export const STORE_FONT_APPS = ['apps/storefront', 'apps/theme-lab', 'apps/seller/frontend'];

export function storeFontCopies() {
  const out = [];
  for (const family of Object.values(STORE_FONT_FAMILIES)) {
    const files = [...family.files.map((entry) => entry.file), 'LICENSE.txt'];
    for (const file of files) {
      const target = file === 'LICENSE.txt' ? `${family.folder}-LICENSE.txt` : file;
      for (const app of STORE_FONT_APPS) {
        out.push({ from: join(pkg, 'store-fonts', family.folder, file), to: join(repo, app, 'public', ...STORE_FONT_PUBLIC_PATH.split('/').filter(Boolean), target) });
      }
    }
  }
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const copies = storeFontCopies();
  for (const { from, to } of copies) {
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(from, to);
  }
  console.log(`${copies.length} files copied to ${STORE_FONT_APPS.length} apps`);
}
