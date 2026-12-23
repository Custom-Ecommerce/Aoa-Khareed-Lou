import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve, sep } from 'node:path';
import { createFileOutboxProvider, defaultOutboxDir, linksOf, providerFromEnv, renderTemplate, repoRootFrom } from '../src/index';

// Sprint 16 (decision 4): EMAIL_TRANSPORT=outbox writes every email as files and can never reach a real provider.

const KEY = 're_test_' + 'k'.repeat(24);
const REAL = {
  EMAIL_PROVIDER: 'resend',
  RESEND_API_KEY: KEY,
  EMAIL_FROM: 'Shop <no-reply@example.test>',
  SMTP_HOST: 'smtp.example.test',
  SMTP_PASS: 'pass',
};

const MESSAGE = {
  to: 'seller-a@example.test',
  subject: 'Verify your email',
  text: 'Open https://localhost:3002/verify-email?token=abc to verify.',
  html: '<p><a href="http://localhost:3002/verify-email?token=abc&amp;x=1">Verify</a> <a href=\'https://localhost:3000/help\'>Help</a></p>',
};

test('EMAIL_TRANSPORT=outbox wins over every real provider setting', () => {
  const dir = mkdtempSync(join(tmpdir(), 'outbox-'));
  try {
    assert.equal(providerFromEnv({ ...REAL, EMAIL_TRANSPORT: 'outbox', EMAIL_OUTBOX_DIR: dir }).name, 'outbox');
    assert.equal(providerFromEnv({ ...REAL, EMAIL_PROVIDER: 'smtp', EMAIL_TRANSPORT: ' OUTBOX ', EMAIL_OUTBOX_DIR: dir }).name, 'outbox');
    // Without the transport the existing choice is unchanged.
    assert.equal(providerFromEnv(REAL).name, 'resend');
    assert.equal(providerFromEnv({}).name, 'log');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('an unknown EMAIL_TRANSPORT is refused, never a real send', async () => {
  const provider = providerFromEnv({ ...REAL, EMAIL_TRANSPORT: 'resend' });
  assert.equal(provider.name, 'unconfigured');
  const result = await provider.send(MESSAGE);
  assert.equal(result.ok, false);
  assert.equal(JSON.stringify(result).includes(KEY), false);
});

test('the outbox writes .html and .json with to, subject and links, and makes no network call', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'outbox-'));
  const realFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = (async () => {
    fetchCalls += 1;
    throw new Error('network is not allowed in this test');
  }) as typeof fetch;
  try {
    const provider = providerFromEnv({ ...REAL, EMAIL_TRANSPORT: 'outbox', EMAIL_OUTBOX_DIR: dir });
    const result = await provider.send(MESSAGE);
    assert.deepEqual(result, { ok: true, status: 'skipped' });
    assert.equal(fetchCalls, 0);

    const files = readdirSync(dir).sort();
    assert.equal(files.length, 2);
    const json = files.find((f) => f.endsWith('.json'))!;
    const html = files.find((f) => f.endsWith('.html'))!;
    assert.ok(json.includes('verify-your-email'));
    assert.equal(readFileSync(join(dir, html), 'utf8'), MESSAGE.html);
    const meta = JSON.parse(readFileSync(join(dir, json), 'utf8'));
    assert.equal(meta.transport, 'outbox');
    assert.equal(meta.sent, false);
    assert.equal(meta.to, MESSAGE.to);
    assert.equal(meta.subject, MESSAGE.subject);
    assert.equal(meta.html, html);
    assert.deepEqual(meta.links, [
      'http://localhost:3002/verify-email?token=abc&x=1',
      'https://localhost:3000/help',
      'https://localhost:3002/verify-email?token=abc',
    ]);
  } finally {
    globalThis.fetch = realFetch;
    rmSync(dir, { recursive: true, force: true });
  }
});

test('two emails in the same millisecond get two file pairs', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'outbox-'));
  try {
    const at = new Date('2026-12-23T10:00:00.000Z');
    const provider = createFileOutboxProvider({ dir, now: () => at });
    await provider.send(MESSAGE);
    await provider.send(MESSAGE);
    assert.equal(readdirSync(dir).length, 4);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a folder that cannot be written fails as retryable instead of throwing', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'outbox-'));
  try {
    const blocker = join(dir, 'a-file');
    writeFileSync(blocker, 'x');
    const result = await createFileOutboxProvider({ dir: join(blocker, 'below') }).send(MESSAGE);
    assert.equal(result.ok, false);
    assert.equal(!result.ok && result.retryable, true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a real template renders into the outbox with its link', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'outbox-'));
  try {
    const rendered = renderTemplate('email_verify', { appName: 'AoaKhareedLou', customerName: 'Ayesha', actionLink: 'http://localhost:3002/verify-email?token=t1', validFor: '24 hours' });
    await createFileOutboxProvider({ dir }).send({ to: 'a@example.test', subject: rendered.subject, text: rendered.text, html: rendered.html });
    const json = readdirSync(dir).find((f) => f.endsWith('.json'))!;
    const meta = JSON.parse(readFileSync(join(dir, json), 'utf8'));
    assert.ok(meta.links.includes('http://localhost:3002/verify-email?token=t1'), JSON.stringify(meta.links));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('linksOf keeps order and drops repeats', () => {
  assert.deepEqual(linksOf({ html: '<a href="https://a.test/1">x</a><a href="https://a.test/1">y</a>', text: 'see https://a.test/1 and https://b.test/2.' }), [
    'https://a.test/1',
    'https://b.test/2.',
  ]);
});

test('the default folder is verify/outbox of the repo, found from any app folder', () => {
  const root = repoRootFrom(process.cwd());
  assert.equal(defaultOutboxDir(join(root, 'apps', 'seller', 'backend')), join(root, 'verify', 'outbox'));
});

// Proof that no code path reaches a real provider while EMAIL_TRANSPORT=outbox: the only places that make a Resend or SMTP
// provider, or load nodemailer, or name the Resend address, are the provider files and providerFromEnv itself (which checks
// the transport first). Every app sends through enqueueNotification / flushOutbox, whose provider defaults to providerFromEnv().
test('no source outside the provider files can make a real email provider', () => {
  const root = repoRootFrom(process.cwd());
  const allowed = new Set(
    ['packages/notifications/src/providers/resend.ts', 'packages/notifications/src/providers/smtp.ts', 'packages/notifications/src/providers/select.ts'].map((p) => resolve(root, p)),
  );
  const pattern = /createResendProvider\s*\(|createSmtpProvider\s*\(|from\s+['"]nodemailer['"]|import\(\s*['"]nodemailer['"]|require\(\s*['"]nodemailer['"]|api\.resend\.com|RESEND_API_URL/;
  const skip = new Set(['node_modules', '.next', '.turbo', 'dist', 'build', 'coverage', 'test', 'tests', '__tests__', '.expo']);
  const offenders: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir)) {
      if (skip.has(entry)) continue;
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.(ts|tsx|js|mjs|cjs)$/.test(entry) && !/\.(test|spec)\.[cm]?[tj]sx?$/.test(entry) && !allowed.has(full)) {
        if (pattern.test(readFileSync(full, 'utf8'))) offenders.push(relative(root, full).split(sep).join('/'));
      }
    }
  };
  walk(join(root, 'apps'));
  walk(join(root, 'packages'));
  assert.deepEqual(offenders, []);
  // And providerFromEnv checks the transport before EMAIL_PROVIDER.
  const select = readFileSync(join(root, 'packages/notifications/src/providers/select.ts'), 'utf8');
  assert.ok(select.indexOf("'EMAIL_TRANSPORT'") < select.indexOf("'EMAIL_PROVIDER'"));
});
