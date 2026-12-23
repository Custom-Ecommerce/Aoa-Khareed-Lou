import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Sprint 15 phase 7B: the platform is called AoaKhareedLou; the old name does not come back in user-facing source (scripts/check-brand.mjs, `pnpm check:brand`).

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', '..', '..');

async function guard(): Promise<{ run: () => { offenders: unknown[]; stale: string[]; used: string[]; defaultOk: boolean }; scanText: (t: string) => Array<{ line: number; kind: string }> }> {
  return (await import(pathToFileURL(join(ROOT, 'scripts', 'check-brand.mjs')).href)) as never;
}

test('the guard finds the old name in any spelling of the brand and the bare old word, and nothing else', async () => {
  const { scanText } = await guard();
  assert.deepEqual(scanText('const a = "Markazify";\nok line\n<b>MARKAZIFY</b>\nMarkaz admin\n').map((f) => [f.line, f.kind]), [[1, 'old name'], [3, 'old name'], [4, 'old word']]);
  // Internal names are not the brand: the npm scope, cookie names, lower-case ids and addresses are kept on purpose.
  assert.deepEqual(scanText('import x from "@markaz/contracts"; const c = "mz-theme"; const d = "seller.markazify.com"; const id = "com.markazify.seller"; AoaKhareedLou'), []);
});

test('the repository is clean: no offender, no stale allow-list entry, and the default name is the one name', async () => {
  const { run } = await guard();
  const result = run();
  assert.deepEqual(result.offenders, []);
  assert.deepEqual(result.stale, []);
  assert.equal(result.defaultOk, true);
  assert.ok(result.used.length >= 1);
});

test('the central brand module is the one place with the default; the marketing brand file takes it from there', async () => {
  const brand = await readFile(join(ROOT, 'packages', 'contracts', 'src', 'brand.ts'), 'utf8');
  assert.match(brand, /PLATFORM_NAME_DEFAULT = 'AoaKhareedLou'/);
  const storefrontBrand = await readFile(join(ROOT, 'apps', 'storefront', 'lib', 'brand.ts'), 'utf8');
  assert.match(storefrontBrand, /PLATFORM_NAME_DEFAULT/);
  assert.equal(/'AoaKhareedLou'|"AoaKhareedLou"/.test(storefrontBrand), false, 'no second copy of the name in the marketing brand file');
});

test('the project-tracker pages are skipped by the guard itself (one list, read here from the guard, so the guard and this test cannot disagree)', async () => {
  const { SKIP_PREFIX, SKIP_FILE } = (await guard()) as unknown as { SKIP_PREFIX: string[]; SKIP_FILE: Set<string> };
  // Repo reorganize R1: the tracker (index.html, versions/) lives in docs/project/tracker/, the sprint 15 prompts in docs/project/sprints/sprint-15/.
  const skipped = (file: string) => SKIP_FILE.has(file) || SKIP_PREFIX.some((p) => file.startsWith(p));
  assert.ok(skipped('docs/project/tracker/versions/v1/version1.html'), 'versions/ tracker pages say "ex-Markazify" on purpose');
  assert.ok(SKIP_PREFIX.includes('docs/project/sprints/sprint-15/'));
  assert.ok(skipped('docs/project/tracker/index.html'), 'the tracker page');
});
