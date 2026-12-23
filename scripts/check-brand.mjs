// Sprint 15 phase 7B: the brand guard. The platform's name is "AoaKhareedLou" (one word; the built-in default lives in packages/contracts/src/brand.ts and the owner can
// change it in the admin console). The old name must not come back in user-facing source: it fails on
//   - the old name as a word, spelled Markazify or MARKAZIFY (in a string, a comment, a document, a test)
//   - the bare old word "Markaz" in prose
// Kept on purpose (never flagged, listed by `--list`): INTERNAL names that are not the brand: the npm scope @markaz/*, the repository and package names, the cookie
// names (mz-*), database and collection names, environment variable names, internal route names, and the lower-case technical ids that point at addresses and apps that
// are not ours to invent (the placeholder domain markazify.com and its subdomains, the TXT label _markazify-verify, the mobile bundle ids com.markazify.*, the app slugs
// markazify-admin / markazify-seller, the reserved-slug list). The owner replaces those with the real ones (the owner TODO list in the phase 7B report).
// The allow-list below is files that may name the old name on purpose (history, a test that proves the old spelling is refused, the sample env files, which this
// project never edits). A stale entry fails the guard, so it cannot grow into a blanket.
//   node scripts/check-brand.mjs          exits 1 and lists every offender
//   node scripts/check-brand.mjs --list   also prints what is kept on purpose
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const DEFAULT_NAME = 'AoaKhareedLou';
const OLD_NAME = /\b(?:Markazify|MARKAZIFY)\b/g;
const OLD_WORD = /\bMarkaz\b/g;

/** Files that may name the old name, each with the reason. A file that no longer does fails the guard (stale). */
export const ALLOWED = {
  'apps/admin/backend/.env.example': 'sample env file: never edited by this project; the sender example still shows the old name (owner TODO)',
  'apps/seller/backend/.env.example': 'sample env file: never edited by this project; the sender example still shows the old name (owner TODO)',
  'apps/seller/backend/test/domain-ports.test.ts': 'proves a platform host written in the old spelling is still classified as the platform',
  'apps/seller/backend/test/domain-validation.test.ts': 'proves a platform host written in capitals is refused as a custom domain',
  'packages/platform-kit/src/tenancy-host.test.ts': 'proves a platform host written in capitals is classified as the platform',
  'apps/admin/backend/test/bootstrap-admin-plan.test.ts': 'a database name that must be refused ("Markaz-TEST")',
  'apps/seller/backend/test/brand-rename.test.ts': 'proves the guard finds the old spellings',
  'scripts/check-brand.mjs': 'this guard names the old spellings',
};

/** Paths never read: other people's history, generated files and binaries. The project-management pages (docs/project/sprints/sprint-15/ and the tracker in
 *  docs/project/tracker/: index.html, versions/, csv-files/) say "ex-Markazify" on purpose when they refer to the old name. Exported so the seller-backend brand
 *  test reads this same list. The sprint 12 and sprint 13 prompts (docs/project/sprints/sprint-12/, sprint-13/) ARE read. */
export const SKIP_PREFIX = ['graphify-out/', 'docs/project/sprints/sprint-15/', 'docs/project/tracker/', 'verify/'];
export const SKIP_FILE = new Set(['pnpm-lock.yaml']);
const TEXT = /\.(?:ts|tsx|js|jsx|mjs|cjs|json|md|mdx|txt|css|html|yml|yaml|vtt|svg|example|sh|env)$|(?:^|\/)\.env[^/]*$/i;

function trackedFiles() {
  const out = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: repo, maxBuffer: 1 << 28 }).toString('utf8');
  return out.split('\0').filter(Boolean);
}

/** One file's findings: [{ line, text, kind }]. */
export function scanText(text) {
  const findings = [];
  const lines = text.split(/\r?\n/);
  lines.forEach((line, index) => {
    OLD_NAME.lastIndex = 0;
    OLD_WORD.lastIndex = 0;
    if (OLD_NAME.test(line)) findings.push({ line: index + 1, text: line.trim().slice(0, 140), kind: 'old name' });
    else if (OLD_WORD.test(line)) findings.push({ line: index + 1, text: line.trim().slice(0, 140), kind: 'old word' });
  });
  return findings;
}

export function run({ list = false } = {}) {
  const offenders = [];
  const used = new Set();
  let read = 0;
  for (const file of trackedFiles()) {
    if (SKIP_FILE.has(file) || SKIP_PREFIX.some((p) => file.startsWith(p)) || !TEXT.test(file)) continue;
    let text;
    try {
      text = fs.readFileSync(path.join(repo, file), 'utf8');
    } catch {
      continue;
    }
    read += 1;
    const found = scanText(text);
    if (found.length === 0) continue;
    if (Object.prototype.hasOwnProperty.call(ALLOWED, file)) used.add(file);
    else for (const f of found) offenders.push({ file, ...f });
  }
  const stale = Object.keys(ALLOWED).filter((file) => !used.has(file) && fs.existsSync(path.join(repo, file)) && !file.startsWith('scripts/'));
  // The default must stay the one name.
  const brandSource = fs.readFileSync(path.join(repo, 'packages/contracts/src/brand.ts'), 'utf8');
  const defaultOk = new RegExp(`PLATFORM_NAME_DEFAULT\\s*=\\s*'${DEFAULT_NAME}'`).test(brandSource);
  return { read, offenders, stale, used: [...used], defaultOk };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { read, offenders, stale, used, defaultOk } = run();
  let failed = false;
  if (!defaultOk) {
    console.error(`packages/contracts/src/brand.ts: PLATFORM_NAME_DEFAULT is not '${DEFAULT_NAME}'`);
    failed = true;
  }
  for (const o of offenders) {
    console.error(`${o.file}:${o.line}  ${o.kind}: ${o.text}`);
    failed = true;
  }
  for (const s of stale) {
    console.error(`${s}  is in the allow-list but no longer names the old name: remove the entry`);
    failed = true;
  }
  if (process.argv.includes('--list')) {
    console.log('allowed on purpose:');
    for (const file of used) console.log(`  ${file}  (${ALLOWED[file]})`);
  }
  if (failed) {
    console.error('check:brand failed');
    process.exit(1);
  }
  console.log(`check:brand OK: ${read} files, ${used.length} allowed file(s), default name ${DEFAULT_NAME}`);
}
