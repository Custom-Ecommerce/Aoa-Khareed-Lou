import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createLevelCheck, LEVEL_CHECK_GAP_MS } from '../lib/level-check';

// S12-B5: the whole admin console reads through the shared cache layer. Which kind each screen names, where the tab-focus refresh is on,
// that money screens are strict, that forms are read fresh, and that every write drops the cache.
const read = (path: string): string => readFileSync(join(process.cwd(), ...path.split('/')), 'utf8').replace(/\r\n/g, '\n');
const stale = read('../../../packages/web-query/src/stale.ts');

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(join(process.cwd(), ...dir.split('/')))) {
    const path = `${dir}/${name}`;
    if (statSync(join(process.cwd(), ...path.split('/'))).isDirectory()) walk(path, out);
    else if (/\.tsx$/.test(name)) out.push(path);
  }
  return out;
}

const COMPONENTS = walk('components');

/** The `{ kind: "x", name: "y" ... }` that follows each useAdminFetch call in a file. */
function reads(file: string): Array<{ kind: string; name: string; focus: boolean }> {
  const text = read(file);
  const out: Array<{ kind: string; name: string; focus: boolean }> = [];
  for (const match of text.matchAll(/\{ kind: "(\w+)", name: "(\w+)"(, refreshOnFocus: true)? \}/g)) {
    out.push({ kind: match[1]!, name: match[2]!, focus: match[3] !== undefined });
  }
  return out;
}

const classOf = (kind: string): string => new RegExp(`\\b${kind}: '(\\w+)'`).exec(stale)?.[1] ?? 'missing';

test('every admin read names the kind of data it holds', () => {
  let total = 0;
  for (const file of COMPONENTS) {
    const text = read(file);
    const calls = (text.match(/useAdminFetch[<(]/g) ?? []).length;
    if (calls === 0) continue;
    total += calls;
    assert.equal(reads(file).length, calls, `${file} has a read with no kind`);
  }
  assert.equal(total, 32, 'the console has 32 cached reads');
});

test('every kind an admin read names is in the stale-time table', () => {
  for (const file of COMPONENTS) for (const one of reads(file)) assert.notEqual(classOf(one.kind), 'missing', `${file}: ${one.kind}`);
});

test('money screens (payouts, commission, subscriptions, overview) are strict: a skeleton, never an old figure', () => {
  const money: Array<[string, string]> = [
    ['components/commission/payouts-panel.tsx', 'payouts'],
    ['components/commission/payout-history-panel.tsx', 'payouts'],
    ['components/commission/rates-panel.tsx', 'commission'],
    ['components/commission/history-panel.tsx', 'commission'],
    ['components/commission/report-dialog.tsx', 'commission'],
    ['components/subscriptions/subscriptions-view.tsx', 'subscription'],
    ['components/subscription-payments/payments-view.tsx', 'subscription'],
    ['components/overview/overview-view.tsx', 'overview'],
  ];
  for (const [file, kind] of money) {
    assert.ok(reads(file).some((one) => one.kind === kind), `${file} names ${kind}`);
    assert.equal(classOf(kind), 'money', kind);
  }
  assert.match(stale, /money: \{ staleTime: 10_000, gcTime: 10_000, strict: true \}/);
});

test('tab-focus refresh is on for the plain lists and for nothing else', () => {
  const on = COMPONENTS.filter((file) => reads(file).some((one) => one.focus)).sort();
  assert.deepEqual(
    on,
    [
      'components/audit/audit-view.tsx',
      'components/orders/orders-view.tsx',
      'components/products/products-view.tsx',
      'components/referrals/referrals-view.tsx',
      'components/reviews/reviews-view.tsx',
      'components/sellers/sellers-view.tsx',
      'components/stores/stores-view.tsx',
      'components/support/contact-view.tsx',
      'components/support/support-view.tsx',
      'components/users/users-view.tsx',
    ].sort(),
  );
});

test('a form, an editor or a money screen never refreshes on focus, and a form is read fresh when it opens', () => {
  const forms: Array<[string, string]> = [
    ['components/settings/settings-view.tsx', 'adminForm'],
    ['components/appearance/appearance-view.tsx', 'adminForm'],
    ['components/platform-banner/banner-view.tsx', 'adminForm'],
    ['components/site-content/section-view.tsx', 'adminForm'],
    ['components/sellers/store-limit-dialog.tsx', 'adminForm'],
  ];
  for (const [file, kind] of forms) {
    const found = reads(file);
    assert.ok(found.length > 0 && found.every((one) => one.kind === kind && !one.focus), file);
    assert.equal(classOf(kind), 'live');
  }
  for (const file of [
    'components/commission/payouts-panel.tsx',
    'components/commission/payout-history-panel.tsx',
    'components/commission/rates-panel.tsx',
    'components/commission/history-panel.tsx',
    'components/subscriptions/subscriptions-view.tsx',
    'components/subscription-payments/payments-view.tsx',
    'components/site-content/sections-view.tsx',
    'components/retention/retention-view.tsx',
    'components/sync/sync-view.tsx',
    'components/sync/failed-emails.tsx',
  ]) {
    assert.doesNotMatch(read(file), /refreshOnFocus|refetchOnWindowFocus/, file);
  }
  assert.equal(classOf('adminDetail'), 'live');
});

test('the hook passes the focus option on and never turns it on by itself', () => {
  const hook = read('lib/hooks/use-admin-fetch.ts');
  assert.match(hook, /refreshOnFocus: cache\?\.refreshOnFocus === true/);
});

test('every admin write drops the cache: through the mutation hook or useAfterWrite', () => {
  const writers = [
    'components/appearance/appearance-view.tsx',
    'components/retention/retention-view.tsx',
    'components/site-content/section-editor.tsx',
    'components/support/support-view.tsx',
    'components/sync/sync-view.tsx',
    'components/sync/failed-emails.tsx',
    'components/commission/payout-dialog.tsx',
    'components/commission/payout-history-panel.tsx',
    'components/commission/payout-void-dialog.tsx',
    'components/commission/rate-dialog.tsx',
    'components/platform-banner/banner-form.tsx',
    'components/products/moderation-dialog.tsx',
    'components/reviews/reviews-view.tsx',
    'components/sellers/seller-status-dialog.tsx',
    'components/sellers/store-limit-dialog.tsx',
    'components/settings/settings-form.tsx',
    'components/stores/governance-panel.tsx',
    'components/subscriptions/plan-dialog.tsx',
    'components/subscriptions/plan-archive-dialog.tsx',
    'components/subscription-payments/payments-view.tsx',
    'components/users/users-view.tsx',
  ];
  for (const file of writers) assert.match(read(file), /useAdminMutation|useAfterWrite/, file);
  assert.match(read('lib/hooks/use-admin-mutation.ts'), /finally \{[^}]*wrote\(\);/);
});

test('the console keeps one cache per admin and level, and sign-out clears it in every tab', () => {
  const layout = read('app/(dashboard)/layout.tsx');
  assert.match(layout, /scope=\{\{ app: "admin", adminId: user\.id, level: adminLevel \}\}/);
  const menu = read('components/dashboard/user-menu.tsx');
  assert.match(menu, /useSignedOut\(\)/);
  assert.match(menu, /signedOut\(\);/);
});

test('a new sign-in tells every other tab of this browser to forget what it holds', () => {
  const form = read('components/auth/login-form.tsx');
  assert.match(form, /import \{ announceSignedOut \} from "@markaz\/web-query"/);
  assert.match(form, /announceSignedOut\(\);\s*router\.replace\(next\);/);
});

test('a refused read re-reads who the operator is: the cache is cleared and the layout read again, at most once in 30 s', () => {
  const hook = read('lib/hooks/use-admin-fetch.ts');
  assert.match(hook, /query\.error\.status === 403/);
  assert.match(hook, /client\.clear\(\);\s*router\.refresh\(\);/);
  assert.match(hook, /const checkLevel = createLevelCheck\(\);/);
  assert.equal(LEVEL_CHECK_GAP_MS, 30_000);
});

test('a refusal inside the 30 s is not forgotten: one check runs when they end, and a page refused for good does not loop (S12-B8, gate V-05)', () => {
  let clock = 1_000_000;
  const timers: Array<{ at: number; run: () => void }> = [];
  const pass = (ms: number) => {
    clock += ms;
    for (const due of timers.filter((t) => t.at <= clock)) {
      timers.splice(timers.indexOf(due), 1);
      due.run();
    }
  };
  const ran: string[] = [];
  const refused = createLevelCheck(30_000, () => clock, (run, ms) => timers.push({ at: clock + ms, run }));
  refused(() => ran.push('first'));
  assert.deepEqual(ran, ['first'], 'at once');
  pass(5_000);
  refused(() => ran.push('second'));
  refused(() => ran.push('third'));
  assert.deepEqual(ran, ['first'], 'not twice in 30 s');
  assert.equal(timers.length, 1, 'one timer, however many reads were refused');
  pass(24_999);
  assert.equal(ran.length, 1);
  pass(1);
  assert.deepEqual(ran, ['first', 'third'], 'when the 30 s are over, with the newest screen\'s cache');
  pass(120_000);
  assert.deepEqual(ran, ['first', 'third'], 'nothing more by itself');
  refused(() => ran.push('later'));
  assert.deepEqual(ran, ['first', 'third', 'later']);
  refused(() => ran.push('echo'), { wait: false });
  assert.equal(timers.length, 0, 'the same screen refused again right after its check: not queued');
  pass(30_000);
  refused(() => ran.push('try again'), { wait: false });
  assert.deepEqual(ran, ['first', 'third', 'later', 'try again'], 'after the 30 s the same screen may ask again');
});

test('nothing in a cache key can hold a secret: keys are built by the one factory and hashed', () => {
  for (const file of COMPONENTS) assert.doesNotMatch(read(file), /queryKey\s*[:=]/, file);
  const hook = read('lib/hooks/use-admin-fetch.ts');
  assert.match(hook, /useScopedQuery<T>\(/);
});
