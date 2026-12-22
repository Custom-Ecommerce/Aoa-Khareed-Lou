import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// S12-B4: the rest of the seller portal reads through the cache layer. Which kind each page names, where the tab-focus refresh is on, and what is never cached.
const read = (path: string): string => readFileSync(join(process.cwd(), ...path.split('/')), 'utf8').replace(/\r\n/g, '\n');
const STORE = 'app/(dashboard)/s/[storeId]';

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(join(process.cwd(), ...dir.split('/')))) {
    const path = `${dir}/${name}`;
    if (statSync(join(process.cwd(), ...path.split('/'))).isDirectory()) walk(path, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(path);
  }
  return out;
}

/** Every page and component the seller sees (not tests, not the BFF routes). */
const SCREENS = [...walk('app/(dashboard)'), ...walk('components')];

test('each moved page names the stale-time class of what it reads', () => {
  const expected: Array<[string, RegExp]> = [
    [`${STORE}/analytics/page.tsx`, /useStoreQuery<Analytics & \{ error\?: string \}>\("analytics", allowed \? `\/api\/dashboard\/analytics\?period=\$\{period\}` : ""\)/],
    [`${STORE}/earnings/page.tsx`, /useStoreQuery<EarningsData>\("earnings", /],
    [`${STORE}/earnings/page.tsx`, /useStoreQuery<unknown>\("commission", "\/api\/dashboard\/commission"/],
    [`${STORE}/abandoned-carts/page.tsx`, /useStoreQuery<AbandonedCartList>\("carts", /],
    [`${STORE}/api-keys/page.tsx`, /useStoreQuery<ApiKeyListResponse>\("apiKeys", owner \? base : ""\)/],
    [`${STORE}/blocklist/page.tsx`, /useStoreQuery<BlockedContactList>\("blocklist", url\)/],
    [`${STORE}/blog/page.tsx`, /useStoreQuery<\{ docs\?: ArticleListItem\[\] \}>\("articles", articleListUrl\(/],
    [`${STORE}/blog/[id]/page.tsx`, /useStoreQuery<ArticleApiResponse>\("articleDetail"/],
    [`${STORE}/pages/page.tsx`, /useStoreQuery<unknown>\("pages", "\/api\/dashboard\/storePages"/],
    [`${STORE}/pages/[id]/page.tsx`, /useStoreQuery<PageDetail>\("pageDetail"/],
    [`${STORE}/broadcast/page.tsx`, /useStoreQuery<BroadcastList>\("broadcast", /],
    [`${STORE}/referrals/page.tsx`, /useStoreQuery<ReferralOverview & \{ error\?: string \}>\("referrals", owner \? "\/api\/dashboard\/referrals" : ""\)/],
    [`${STORE}/returns/page.tsx`, /useStoreQuery<SellerReturnList & \{ error\?: string \}>\("returns", /],
    [`${STORE}/reviews/page.tsx`, /useStoreQuery<PayloadFindResponse<SellerReview>>\("reviews", /],
    [`${STORE}/team/page.tsx`, /useStoreQuery<TeamListResponse & \{ error\?: string \}>\("team", owner \? base : ""\)/],
    [`${STORE}/domain/page.tsx`, /useStoreQuery<unknown>\("domain", "\/api\/proxy\/domain"\)/],
    ['components/dashboard/settings/StoreSettingsView.tsx', /useStoreQuery<\{ settings\?: StoreSettings; error\?: string \}>\("storeSettings", /],
    ['components/dashboard/settings/ThemeTab.tsx', /useStoreQuery<\{ themes\?: ThemeOption\[\] \}>\("themes", "\/api\/proxy\/themes"\)/],
    ['components/dashboard/online-store/OnlineStoreView.tsx', /useStoreQuery<\{ settings\?: StoreSettings; error\?: string \}>\("storeSettings", /],
    ['components/dashboard/online-store/OnlineStoreView.tsx', /useStoreQuery<unknown>\("themes", "\/api\/proxy\/themes"\)/],
    ['components/dashboard/online-store/StoreOverview.tsx', /useStoreQuery<StoreReadiness>\("readiness", /],
    ['components/dashboard/online-store/FeaturedProducts.tsx', /useStoreQuery<unknown>\("products", "\/api\/dashboard\/products\?featured=1&limit=48"/],
    ['components/dashboard/PlanBanner.tsx', /useStoreQuery<unknown>\("subscription", /],
    ['components/dashboard/SubscriptionSection.tsx', /useStoreQuery<unknown>\("subscription", "\/api\/dashboard\/subscription"/],
    [`${STORE}/account/page.tsx`, /useStoreQuery<\{ user\?: Partial<Me> & \{ email\?: string \} \}>\("account", "\/api\/account\/me"\)/],
    [`${STORE}/account/page.tsx`, /useStoreQuery<\{ prefs\?: Partial<Prefs> \}>\("account", "\/api\/account\/notification-prefs"\)/],
  ];
  for (const [file, pattern] of expected) assert.match(read(file), pattern, file);
});

test('the analytics key holds the period, so every date range is cached on its own', () => {
  const page = read(`${STORE}/analytics/page.tsx`);
  assert.match(page, /period=\$\{period\}/);
  assert.doesNotMatch(page, /useStoreFetch|storeFetch/);
});

test('tab-focus refresh is on for the seven plain lists and for nothing else', () => {
  const on = SCREENS.filter((file) => /refreshOnFocus: true/.test(read(file))).sort();
  assert.deepEqual(
    on,
    [
      'app/(dashboard)/s/[storeId]/abandoned-carts/page.tsx',
      'app/(dashboard)/s/[storeId]/customers/page.tsx',
      'app/(dashboard)/s/[storeId]/inbox/page.tsx',
      'app/(dashboard)/s/[storeId]/pages/page.tsx',
      'app/(dashboard)/s/[storeId]/support/page.tsx',
      'components/dashboard/ProductsList.tsx',
      'components/dashboard/orders/OrdersList.tsx',
    ].sort(),
  );
});

test('a page with a form, an editor or typed input never refreshes on focus', () => {
  const forms = [
    `${STORE}/account/page.tsx`,
    `${STORE}/api-keys/page.tsx`,
    `${STORE}/blocklist/page.tsx`,
    `${STORE}/blog/page.tsx`,
    `${STORE}/blog/[id]/page.tsx`,
    `${STORE}/broadcast/page.tsx`,
    `${STORE}/domain/page.tsx`,
    `${STORE}/earnings/page.tsx`,
    `${STORE}/pages/[id]/page.tsx`,
    `${STORE}/returns/page.tsx`,
    `${STORE}/reviews/page.tsx`,
    `${STORE}/team/page.tsx`,
    'components/dashboard/settings/StoreSettingsView.tsx',
    'components/dashboard/online-store/OnlineStoreView.tsx',
    'components/dashboard/online-store/FeaturedProducts.tsx',
    'components/dashboard/SubscriptionSection.tsx',
  ];
  for (const file of forms) assert.doesNotMatch(read(file), /refreshOnFocus|refetchOnWindowFocus/, file);
});

test('the form pages read their data fresh when they open: settings, account, editors', () => {
  for (const kind of ['storeSettings', 'account', 'articleDetail', 'pageDetail', 'productDetail', 'orderDetail', 'customerDetail']) {
    assert.match(read('../../../packages/web-query/src/stale.ts'), new RegExp(`${kind}: 'live'`), kind);
  }
});

test('the Inbox and Support lists read through the layer and refresh on focus (S12-B5)', () => {
  const inbox = read(`${STORE}/inbox/page.tsx`);
  assert.match(inbox, /useStoreQuery<unknown>\("inbox", contactListUrl\(status, page\), \{ refreshOnFocus: true \}\)/);
  assert.doesNotMatch(inbox, /fetchContactMessages\(/);
  const support = read(`${STORE}/support/page.tsx`);
  assert.match(support, /useStoreQuery<unknown>\("tickets", ticketListUrl\(status, page\), \{ refreshOnFocus: true \}\)/);
  assert.doesNotMatch(support, /fetchTickets\(/);
  // The open message and the ticket thread (where a reply is typed) are still read when opened, not cached.
  assert.match(inbox, /fetchContactMessage\(storeFetch, id\)/);
  assert.match(read(`${STORE}/support/[id]/page.tsx`), /fetchTicket\(storeFetch, id\)/);
});

test('the Online store page starts its draft once: a later read cannot replace what is typed', () => {
  const view = read('components/dashboard/online-store/OnlineStoreView.tsx');
  assert.match(view, /const started = useRef\(false\)/);
  assert.match(view, /if \(!first \|\| started\.current\) return;/);
});

test('POS, checkout, downloads and print pages are never cached', () => {
  for (const file of [
    'components/pos/PosCounter.tsx',
    'components/pos/ShiftScreens.tsx',
    'components/pos/RecentSalesSheet.tsx',
    `${STORE}/pos/receipts/[saleId]/page.tsx`,
    `${STORE}/orders/print/page.tsx`,
    `${STORE}/products/import/page.tsx`,
    'components/dashboard/SalesExportButton.tsx',
  ]) {
    assert.doesNotMatch(read(file), /useStoreQuery|useScopedQuery|refreshOnFocus/, file);
  }
});

test('a save made with a plain fetch still clears the store cache', () => {
  assert.match(read('components/dashboard/SubscriptionSection.tsx'), /\.finally\(wrote\)/);
  assert.match(read(`${STORE}/account/page.tsx`), /\.finally\(wrote\)/);
});

test('a network failure says "Could not reach the server", not the browser words', () => {
  const hook = read('lib/hooks/use-dashboard-fetch.ts');
  assert.match(hook, /Could not reach the server\. Please try again\./);
  assert.doesNotMatch(hook, /err\.message/);
});

test('nothing reads through the old alias or the old home-made cache', () => {
  assert.equal(existsSync(join(process.cwd(), 'lib', 'dashboard-data-context.tsx')), false);
  for (const file of [...SCREENS, ...walk('lib')]) {
    const text = read(file);
    assert.doesNotMatch(text, /dashboard-data-context|useDashboardFetch|kind-of-url|DashboardDataProvider/, file);
  }
});

test('signing in or signing up tells the other tabs who is signed in now, before the page moves on (S12-B8, gate V-05)', () => {
  for (const page of ['app/login/page.tsx', 'app/signup/page.tsx']) {
    const text = read(page);
    assert.match(text, /import \{ announceSignedIn \} from "@markaz\/web-query";/, page);
    assert.match(text, /announceSignedIn\(data\?\.user\?\.id\);[\s\S]*router\.push\(nextAfterAuth\(/, page);
  }
});
