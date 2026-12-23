// Sprint 13 B5: the import-boundary guard. The workspaces depend on each other in one direction only:
//   apps/*      may import packages/* and themes/* by their package NAME (@markaz/contracts, @markaz/theme-stiletto ...), never by a file path;
//   no app imports another app (by name or by path); in particular the storefront never imports seller or admin code;
//   packages/* and themes/* never import an app.
// A relative import may not leave its own workspace (../../packages/x/src/y is a path into another workspace: use the package name and its exports).
// The only place outside a workspace that a relative import may reach is the repo's scripts/ folder (the guard scripts that the guard tests load).
// It reads every import, export ... from, import(), require() and `import x = require()` of every code file (tests and scripts too) with the TypeScript
// pre-processor, so type-only imports count as well.
//   node scripts/check-boundaries.mjs          exits 1 and lists every offender
//   node scripts/check-boundaries.mjs --list   also prints the workspaces and how many files each has
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CODE_FILE, isGenerated, ownerOf, repo, repoFiles, workspaces } from './lib/workspaces.mjs';

const require = createRequire(path.join(repo, 'apps/seller/frontend/package.json'));
const ts = require('typescript');

/** Folders outside every workspace that a relative import may reach. */
const ALLOWED_OUTSIDE = ['scripts/'];

/** The reviewed exceptions (scripts/boundaries-allowlist.json): one file may reach one folder of another workspace by a relative path. */
export function loadAllowlist() {
  return JSON.parse(fs.readFileSync(path.join(repo, 'scripts/boundaries-allowlist.json'), 'utf8')).entries;
}

/** The resolved repo-relative target of a relative import, else null. */
function relativeTarget(fromRel, spec) {
  return spec.startsWith('.') ? path.posix.normalize(path.posix.join(path.posix.dirname(fromRel), spec)) : null;
}

function packageNameOf(spec) {
  if (spec.startsWith('@')) return spec.split('/').slice(0, 2).join('/');
  return spec.split('/')[0];
}

function describe(ws) {
  return ws ? ws.kind + ' ' + ws.dir + ' (' + ws.name + ')' : 'outside every workspace';
}

/** Every module specifier of a piece of source. */
export function specifiersOf(source) {
  const info = ts.preProcessFile(source, true, true);
  return info.importedFiles.map((f) => f.fileName);
}

/**
 * The boundary problem of one import, or null.
 * @param {string} fromRel  repo-relative path of the importing file
 * @param {string} spec     the module specifier as written
 */
export function checkImport(fromRel, spec) {
  const owner = ownerOf(fromRel);
  if (!owner) return null; // root tooling (scripts/, docs ...) is not a workspace
  const byName = new Map(workspaces().map((ws) => [ws.name, ws]));

  if (spec.startsWith('.')) {
    const target = path.posix.normalize(path.posix.join(path.posix.dirname(fromRel), spec));
    if (target === owner.dir || target.startsWith(owner.dir + '/')) return null;
    const targetWs = ownerOf(target);
    if (!targetWs && ALLOWED_OUTSIDE.some((dir) => target.startsWith(dir))) return null;
    if (targetWs && targetWs.kind === 'app' && owner.kind === 'app') return appToApp(owner, targetWs, 'by a relative path');
    if (targetWs && targetWs.kind === 'app') return 'a ' + owner.kind + ' must never import an app: imports ' + describe(targetWs) + ' by a relative path';
    return 'a relative import leaves its workspace (' + owner.dir + ') and reaches ' + target + ' in ' + describe(targetWs) + (targetWs ? '; import "' + targetWs.name + '" (or one of its exports) instead' : '');
  }

  const targetWs = byName.get(packageNameOf(spec));
  if (!targetWs || targetWs === owner) return null;
  if (targetWs.kind === 'app' && owner.kind === 'app') return appToApp(owner, targetWs, 'by name');
  if (targetWs.kind === 'app') return 'a ' + owner.kind + ' must never import an app: imports ' + describe(targetWs);
  return null;
}

function appToApp(owner, target, how) {
  if (owner.dir === 'apps/storefront' && /^apps\/(seller|admin)\//.test(target.dir)) {
    return 'the storefront must never import seller or admin code: imports ' + describe(target) + ' ' + how;
  }
  return 'no app imports another app: imports ' + describe(target) + ' ' + how;
}

/** The violations in one file's source (used by the unit test with made-up paths). */
// An allowlist entry covers only a relative import, and never lets the storefront reach seller or admin code.
export function checkSource(fromRel, source, allowlist = [], used = new Set()) {
  const out = [];
  for (const spec of specifiersOf(source)) {
    const reason = checkImport(fromRel, spec);
    if (!reason) continue;
    const target = relativeTarget(fromRel, spec);
    const storefrontToPortal = fromRel.startsWith('apps/storefront/') && target && /^apps\/(seller|admin)\//.test(target);
    const entry = target && !storefrontToPortal ? allowlist.find((e) => e.file === fromRel && (target === e.target || target.startsWith(e.target + '/'))) : undefined;
    if (entry) {
      used.add(entry);
      continue;
    }
    out.push({ file: fromRel, spec, reason });
  }
  return out;
}

export function checkAll() {
  const violations = [];
  const allowlist = loadAllowlist();
  const used = new Set();
  let files = 0;
  for (const rel of repoFiles()) {
    if (!CODE_FILE.test(rel) || isGenerated(rel) || !ownerOf(rel)) continue;
    files += 1;
    violations.push(...checkSource(rel, fs.readFileSync(path.join(repo, rel), 'utf8'), allowlist, used));
  }
  for (const entry of allowlist) {
    if (!used.has(entry)) violations.push({ file: entry.file, spec: entry.target, reason: 'stale allowlist entry in scripts/boundaries-allowlist.json (no such import any more): remove it' });
  }
  return { violations, files, allowed: used.size, workspaces: workspaces() };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { violations, files, allowed, workspaces: list } = checkAll();
  if (process.argv.includes('--list')) for (const ws of list) console.log(ws.kind.padEnd(7), ws.dir, ws.name);
  if (violations.length > 0) {
    console.error('check:boundaries FAILED: ' + violations.length + ' import(s) cross a workspace boundary:');
    for (const v of violations) console.error('  ' + v.file + '  "' + v.spec + '"  ' + v.reason);
    process.exit(1);
  }
  console.log('check:boundaries OK: ' + files + ' files in ' + list.length + ' workspaces; apps import packages and themes by name only, no app imports another app, no package or theme imports an app (' + allowed + ' reviewed exceptions in scripts/boundaries-allowlist.json)');
}
