import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { platformHostsFromEnv } from '../src/lib/domain-validation';

// Sprint 17 (D-144, decision 33): the old brand is in no web address and no DNS record name of the source, and nothing falls back to its address.
// check:brand skips lower-case addresses on purpose (BUG-S16-118 slipped through there), so they are looked for here.

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..', '..', '..');
const OLD = 'markaz' + 'ify';
/** The ids of the phone apps (version 2) are internal names the owner keeps (D-141), also inside their Play Store address. */
const KEPT = new RegExp('\\bcom\\\\?\\.' + OLD + '\\\\?\\.(?:admin|seller)\\b', 'gi');
/** name.tld (also written as a pattern, name\.tld), the DNS record name, and the name anywhere in an address or after an @. */
const ADDRESS = [new RegExp(OLD + '(?:\\\\?\\.[a-z]|-verify)', 'i'), new RegExp('(?://|www\\.|@)[^\\s"\'`<>]*' + OLD, 'i')];
const addressesIn = (text: string): string[] => text.split(/\r?\n/).map((line) => line.replace(KEPT, '')).filter((line) => ADDRESS.some((pattern) => pattern.test(line)));

/** Files that name it on purpose, with the number of such lines. */
const ALLOWED: Readonly<Record<string, number>> = {
  // The record a seller may have added before the rename: it must keep working.
  'apps/seller/backend/src/lib/domain-service.ts': 1,
  'apps/seller/backend/test/domain-ports.test.ts': 1,
  // Proves what check:brand skips.
  'apps/seller/backend/test/brand-rename.test.ts': 1,
};

test('the search finds addresses, mail addresses, patterns and the record name, and leaves internal names alone', () => {
  const found = [OLD + '.com', 'https://zara.' + OLD + '.pk/x', 'admin@' + OLD + '.test', '/seller\\.' + OLD + '\\.com/', '_' + OLD + '-verify.shop.pk', 'https://facebook.com/' + OLD, 'CNAME.' + OLD.toUpperCase() + '.COM'];
  for (const line of found) assert.equal(addressesIn(line).length, 1, line);
  const kept = ['com.' + OLD + '.seller', 'https://play.google.com/store/apps/details?id=com.' + OLD + '.admin', '"slug": "' + OLD + '-admin"', '@markaz/contracts', 'markaz-admin-session', '"markaz", "' + OLD + '", "official"'];
  assert.deepEqual(kept.flatMap(addressesIn), []);
});

test('no web address and no DNS record name in apps, packages, themes and scripts has the old name', () => {
  const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', 'apps', 'packages', 'themes', 'scripts'], { cwd: ROOT, maxBuffer: 1 << 28 }).toString('utf8').split('\0');
  const source = files.filter((file) => /\.(?:tsx?|[cm]?jsx?|json|css|html|md)$/.test(file));
  assert.ok(source.length > 1000, String(source.length));
  const offenders: string[] = [];
  const allowed: Record<string, number> = {};
  for (const file of source) {
    let text: string;
    try {
      text = readFileSync(join(ROOT, file), 'utf8');
    } catch {
      continue; // deleted in the working copy
    }
    const lines = addressesIn(text);
    if (lines.length === 0) continue;
    if (ALLOWED[file] === undefined) offenders.push(...lines.map((line) => file + ': ' + line.trim().slice(0, 120)));
    else allowed[file] = lines.length;
  }
  assert.deepEqual(offenders, []);
  assert.deepEqual(allowed, ALLOWED, 'an entry is out of date');
});

test('the storefront has no address of its own to fall back to: its public address is ROOT_DOMAIN, on this machine localhost', () => {
  const read = (file: string) => readFileSync(join(ROOT, 'apps', 'storefront', file), 'utf8');
  assert.doesNotMatch(read('lib/brand.ts'), /ROOT_DOMAIN|domain/i);
  assert.match(read('lib/seo.ts'), /export const SITE_URL = new URL\(platformHomeUrl\(\)\);/);
  assert.deepEqual(platformHostsFromEnv({}), [], 'the seller backend names no host either');
});

test('both servers say it at start-up when ROOT_DOMAIN is missing in production', async () => {
  for (const file of ['apps/storefront/instrumentation.ts', 'apps/seller/backend/src/instrumentation.ts']) {
    assert.match(readFileSync(join(ROOT, file), 'utf8'), /reportMissingRootDomain\(process\.env\)/, file);
  }
  const saved = { NODE_ENV: process.env.NODE_ENV, NEXT_RUNTIME: process.env.NEXT_RUNTIME, ROOT_DOMAIN: process.env.ROOT_DOMAIN };
  const env = process.env as Record<string, string | undefined>;
  const realError = console.error;
  const logged: string[] = [];
  console.error = (...args: unknown[]) => void logged.push(args.map(String).join(' '));
  try {
    const { register } = await import('../src/instrumentation');
    env.NODE_ENV = 'production';
    env.NEXT_RUNTIME = 'nodejs';
    delete env.ROOT_DOMAIN;
    await register();
    assert.equal(logged.length, 1);
    assert.match(logged[0]!, /ROOT_DOMAIN is required/);
    env.ROOT_DOMAIN = 'shops.example';
    await register();
    assert.equal(logged.length, 1, 'silent when it is set');
  } finally {
    console.error = realError;
    for (const [name, value] of Object.entries(saved)) if (value === undefined) delete env[name]; else env[name] = value;
  }
});

test('check:env names ROOT_DOMAIN as required in production, and fails without it when it is run for production', () => {
  const run = (args: string[], extra: Record<string, string>) => {
    const { ROOT_DOMAIN: _root, NODE_ENV: _mode, ...rest } = process.env;
    const result = spawnSync(process.execPath, ['scripts/check-env-coverage.mjs', ...args], { cwd: ROOT, encoding: 'utf8', env: { ...rest, ...extra } as NodeJS.ProcessEnv });
    return { status: result.status, text: result.stdout + result.stderr };
  };
  const plain = run([], {});
  assert.equal(plain.status, 0, plain.text);
  assert.match(plain.text, /required in production: ROOT_DOMAIN/);
  for (const [args, env] of [[['--production'], {}], [[], { NODE_ENV: 'production' }], [['--production'], { ROOT_DOMAIN: '  ' }]] as Array<[string[], Record<string, string>]>) {
    const missing = run(args, env);
    assert.equal(missing.status, 1, missing.text);
    assert.match(missing.text, /apps\/storefront: ROOT_DOMAIN is required/);
    assert.match(missing.text, /apps\/seller\/backend: ROOT_DOMAIN is required/);
  }
  assert.equal(run(['--production'], { ROOT_DOMAIN: 'shops.example' }).status, 0);
});
