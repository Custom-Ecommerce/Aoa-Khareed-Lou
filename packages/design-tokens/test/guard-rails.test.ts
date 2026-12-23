import assert from 'node:assert/strict';
import { test } from 'node:test';

// Sprint 13 B5: the three guard-rail scripts (also the first steps of `pnpm lint` and CI steps). Each one passes on the repo as it is and really fails
// (or, for the size rule, really warns) on a deliberate violation. The scripts live in the repo's scripts/ folder, next to the other guards.
const scriptUrl = (name: string): string => new URL('../../../scripts/' + name, import.meta.url).href;

type Violation = { file: string; spec: string; reason: string };
type Boundaries = {
  checkAll: () => { violations: Violation[]; files: number; allowed: number; workspaces: Array<{ dir: string; kind: string }> };
  checkSource: (file: string, source: string, allowlist?: Array<{ file: string; target: string; reason: string }>) => Violation[];
  loadAllowlist: () => Array<{ file: string; target: string; reason: string }>;
};
type RouteExports = {
  checkAll: () => { violations: Array<{ file: string; line: number; name: string; reason: string }>; checked: string[]; typeExports: number };
  checkSource: (file: string, source: string) => Array<{ name: string; reason: string }>;
};
type FileSize = {
  MAX_LINES: number;
  checkAll: (max?: number) => { over: Array<{ file: string; lines: number }>; files: number };
  isCounted: (file: string) => boolean;
  lineCount: (text: string) => number;
};

const boundaries = async (): Promise<Boundaries> => (await import(scriptUrl('check-boundaries.mjs'))) as Boundaries;
const routeExports = async (): Promise<RouteExports> => (await import(scriptUrl('check-route-exports.mjs'))) as RouteExports;
const fileSize = async (): Promise<FileSize> => (await import(scriptUrl('check-file-size.mjs'))) as FileSize;

test('import boundaries: the repo has no import across a workspace boundary, except the reviewed allowlist', async () => {
  const guard = await boundaries();
  const { violations, files, allowed, workspaces } = guard.checkAll();
  assert.deepEqual(violations.map((v) => v.file + ' ' + v.spec + ' ' + v.reason), []);
  assert.ok(files > 2000, 'the guard really scanned the code files: ' + files);
  assert.ok(workspaces.length >= 27, 'every workspace is known: ' + workspaces.length);
  assert.equal(allowed, guard.loadAllowlist().length, 'every allowlist entry is still used');
  for (const entry of guard.loadAllowlist()) assert.ok(entry.reason.length > 20, 'every exception has a reason: ' + entry.file);
});

test('import boundaries: the guard really fails on an app-to-app, package-to-app or path import', async () => {
  const guard = await boundaries();
  const reasons = (file: string, source: string): string[] => guard.checkSource(file, source).map((v) => v.reason);

  // The storefront never imports seller or admin code: by path or by name.
  assert.match(reasons('apps/storefront/lib/x.ts', "import { a } from '../../seller/backend/src/lib/orders';")[0] ?? '', /^the storefront must never import seller or admin code/);
  assert.match(reasons('apps/storefront/lib/x.ts', "import type { A } from '@markaz/admin-frontend';")[0] ?? '', /^the storefront must never import seller or admin code/);
  // No app imports another app.
  assert.match(reasons('apps/admin/frontend/lib/x.ts', "const m = await import('@markaz/seller-portal');")[0] ?? '', /^no app imports another app/);
  assert.match(reasons('apps/seller/backend/src/lib/x.ts', "const m = require('../../../../admin/backend/src/lib/y');")[0] ?? '', /^no app imports another app/);
  // Packages and themes never import an app.
  assert.match(reasons('packages/contracts/src/x.ts', "export * from '@markaz/storefront';")[0] ?? '', /^a package must never import an app/);
  assert.match(reasons('themes/rang/src/x.tsx', "import '../../../apps/storefront/app/globals.css';")[0] ?? '', /^a theme must never import an app/);
  // An app reaches a package by its name, not by a path into its folder.
  assert.match(reasons('apps/admin/backend/src/lib/x.ts', "import type { A } from '../../../../../packages/contracts/src/payouts';")[0] ?? '', /^a relative import leaves its workspace/);

  // Allowed: a package by name (and a subpath export), a theme by name, the app's own files and its @/ alias, the repo's scripts/ from a test.
  assert.deepEqual(reasons('apps/storefront/lib/x.ts', "import { a } from '@markaz/contracts/plans'; import '@markaz/theme-milli/styles.css'; import b from './y'; import c from '@/lib/z'; import fs from 'node:fs';"), []);
  assert.deepEqual(reasons('packages/design-tokens/test/x.test.ts', "import { run } from '../../../scripts/check-motion.mjs';"), []);
  // An allowlist entry never lets the storefront reach seller or admin code.
  const sneaky = [{ file: 'apps/storefront/lib/x.ts', target: 'apps/seller', reason: 'not allowed, whatever the reason says' }];
  assert.equal(guard.checkSource('apps/storefront/lib/x.ts', "import '../../seller/backend/src/lib/y';", sneaky).length, 1);
});

test('route exports: every Next route, page and layout file exports only what Next reads', async () => {
  const guard = await routeExports();
  const { violations, checked } = guard.checkAll();
  assert.deepEqual(violations.map((v) => v.file + ':' + v.line + ' ' + v.reason), []);
  assert.ok(checked.length > 600, 'the guard really scanned the Next files: ' + checked.length);
  assert.ok(checked.some((f) => f === 'apps/storefront/middleware.ts'), 'middleware is checked');
});

test('route exports: the guard really fails on a helper exported from a route, page or layout', async () => {
  const guard = await routeExports();
  const names = (file: string, source: string): string[] => guard.checkSource(file, source).map((v) => v.name);
  const route = 'apps/seller/backend/src/app/api/stores/[id]/x/route.ts';
  assert.deepEqual(names(route, 'export function readThing() {}\nexport async function GET() {}\nexport const helperValue = 1;'), ['readThing', 'helperValue']);
  assert.deepEqual(names(route, "const a = 1;\nexport { a as shared };\nexport * from './elsewhere';"), ['shared', '*']);
  // What Next reads is allowed, and type-only exports are erased.
  assert.deepEqual(
    names(route, "export const dynamic = 'force-dynamic';\nexport const runtime = 'nodejs';\nexport async function POST() {}\nexport { POST as PUT };\nexport interface RouteContext { params: Promise<{ id: string }> }\nexport type X = 1;\nexport type { Y } from './y';"),
    [],
  );
  const page = 'apps/seller/frontend/app/(dashboard)/s/[storeId]/x/page.tsx';
  assert.deepEqual(names(page, 'export const metadata = {};\nexport default function P() { return null; }\nexport function Row() { return null; }'), ['Row']);
  assert.deepEqual(names('apps/storefront/app/layout.tsx', 'export const viewport = {};\nexport const revalidate = 60;\nexport default function L() { return null; }'), []);
  assert.deepEqual(names('apps/storefront/middleware.ts', 'export function middleware() {}\nexport const config = {};\nexport const helper = 1;'), ['helper']);
  // A file that is not a Next special file is not checked.
  assert.deepEqual(names('apps/seller/backend/src/lib/route.ts', 'export function anything() {}'), []);
  assert.deepEqual(names('apps/seller/frontend/components/x/page.tsx', 'export function anything() {}'), []);
});

test('file size: no code file is over 800 lines, and the warning really fires above the limit', async () => {
  const guard = await fileSize();
  assert.equal(guard.MAX_LINES, 800);
  const { over, files } = guard.checkAll();
  assert.deepEqual(over, [], 'no code file over 800 lines (B3 split them)');
  assert.ok(files > 2000, 'the guard really counted the code files: ' + files);
  // A lower limit finds the biggest files: the warning really fires.
  const near = guard.checkAll(700).over.map((f) => f.file);
  assert.ok(near.includes('apps/seller/frontend/components/pos/PosCounter.tsx'), near.join(', '));
  assert.equal(guard.lineCount(''), 0);
  assert.equal(guard.lineCount('a\nb\n'), 2);
  assert.equal(guard.lineCount('a\nb'), 2);
  assert.equal(guard.isCounted('packages/mobile-kit/src/ui/primitives.tsx'), false, 'mobile (V2) is not counted');
  assert.equal(guard.isCounted('apps/seller/frontend/components/ui/sidebar.tsx'), false, 'vendor UI primitives are not counted');
  assert.equal(guard.isCounted('apps/seller/frontend/app/next-env.d.ts'), false);
  assert.equal(guard.isCounted('apps/seller/backend/test/products-create-edit.test.ts'), true, 'tests are counted');
});
