import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

// S12-B4: every page names the stale-time class of what it reads. The URL-guessing alias (useDashboardFetch) and the old home-made cache are gone.
const read = (path: string): string => readFileSync(join(process.cwd(), ...path.split('/')), 'utf8').replace(/\r\n/g, '\n');
const STORE = 'app/(dashboard)/s/[storeId]';

test('the pages that read stock, discounts and categories name their stale-time class', () => {
  assert.match(read(`${STORE}/inventory/page.tsx`), /useStoreQuery<ListEnvelope<InventoryProduct>>\("inventory", `\/api\/dashboard\/inventory\?/);
  assert.match(read(`${STORE}/discounts/page.tsx`), /useStoreQuery<PayloadFindResponse<DiscountDoc>>\("discounts", "\/api\/dashboard\/discounts"\)/);
  assert.match(read(`${STORE}/discounts/page.tsx`), /\("discounts", "\/api\/dashboard\/discounts\?archived=true"\)/);
  assert.match(read(`${STORE}/categories/page.tsx`), /useStoreQuery<PayloadFindResponse<CategoryDoc>>\("categories", LIST_URL\)/);
});

test('the old alias and the old cache are gone, and nothing imports them', () => {
  assert.equal(existsSync(join(process.cwd(), 'lib', 'query', 'kind-of-url.ts')), false);
  assert.equal(existsSync(join(process.cwd(), 'lib', 'dashboard-data-context.tsx')), false);
  assert.doesNotMatch(read('lib/hooks/use-dashboard-fetch.ts'), /export const useDashboardFetch/);
});
