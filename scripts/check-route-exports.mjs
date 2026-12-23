// Sprint 13 B5: the Next route-file guard. A Next special file (route.ts, page.tsx, layout.tsx, template, loading, error, not-found, global-error, default,
// the metadata files, middleware.ts, instrumentation.ts) may export ONLY the names Next reads from it. A helper exported from a route file is a trap: Next
// refuses some of them at build time (the "is not a valid Route export field" error) and the others make the file a shared module that other code imports.
// Put helpers in lib/ and import them. Type-only exports (`export type`, `export interface`) are allowed, because they are erased and Next ignores them.
//   node scripts/check-route-exports.mjs          exits 1 and lists every offender
//   node scripts/check-route-exports.mjs --list   also prints every file checked
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isGenerated, repo, repoFiles, workspaces } from './lib/workspaces.mjs';

const require = createRequire(path.join(repo, 'apps/seller/frontend/package.json'));
const ts = require('typescript');

// Route segment config (Next 15): https://nextjs.org/docs/app/api-reference/file-conventions/route-segment-config
const SEGMENT = ['dynamic', 'dynamicParams', 'revalidate', 'fetchCache', 'runtime', 'preferredRegion', 'maxDuration', 'generateStaticParams'];
const PAGE = ['default', 'metadata', 'generateMetadata', 'viewport', 'generateViewport', 'experimental_ppr', ...SEGMENT];
const IMAGE = ['default', 'alt', 'size', 'contentType', 'generateImageMetadata', ...SEGMENT];

/** Allowed value exports per file name (without extension). */
export const ALLOWED = {
  route: ['GET', 'HEAD', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS', ...SEGMENT],
  page: PAGE,
  layout: PAGE,
  template: ['default'],
  loading: ['default'],
  error: ['default'],
  'global-error': ['default', 'metadata'],
  'not-found': ['default', 'metadata'],
  'global-not-found': ['default', 'metadata'],
  default: ['default'],
  forbidden: ['default'],
  unauthorized: ['default'],
  sitemap: ['default', 'generateSitemaps', ...SEGMENT],
  robots: ['default', ...SEGMENT],
  manifest: ['default', ...SEGMENT],
  'opengraph-image': IMAGE,
  'twitter-image': IMAGE,
  icon: IMAGE,
  'apple-icon': IMAGE,
};
/** Files at the app root (next to app/ or src/app/), not inside app/. */
export const ROOT_ALLOWED = {
  middleware: ['default', 'middleware', 'config'],
  instrumentation: ['register', 'onRequestError'],
};

const EXT = /\.(ts|tsx|js|jsx|mjs)$/;

/** The Next apps: every app workspace with a next.config file, and its app folder (src/app or app). */
export function nextApps() {
  const files = new Set(repoFiles());
  return workspaces()
    .filter((ws) => ws.kind === 'app' && ['js', 'mjs', 'ts', 'cjs'].some((ext) => files.has(ws.dir + '/next.config.' + ext)))
    .map((ws) => {
      const appDir = [...files].some((f) => f.startsWith(ws.dir + '/src/app/')) ? ws.dir + '/src/app' : ws.dir + '/app';
      return { ...ws, appDir, rootDir: path.posix.dirname(appDir) };
    });
}

/** @returns {{ name: string, line: number, typeOnly: boolean }[]} every exported name of a piece of source. */
export function exportsOf(source, fileName = 'x.tsx') {
  const sf = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, fileName.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const out = [];
  const line = (node) => sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
  const has = (node, kind) => (ts.canHaveModifiers(node) ? ts.getModifiers(node) ?? [] : []).some((m) => m.kind === kind);
  for (const stmt of sf.statements) {
    if (ts.isExportAssignment(stmt)) {
      out.push({ name: stmt.isExportEquals ? 'export=' : 'default', line: line(stmt), typeOnly: false });
      continue;
    }
    if (ts.isExportDeclaration(stmt)) {
      if (!stmt.exportClause) {
        out.push({ name: '*', line: line(stmt), typeOnly: stmt.isTypeOnly });
      } else if (ts.isNamespaceExport(stmt.exportClause)) {
        out.push({ name: stmt.exportClause.name.text, line: line(stmt), typeOnly: stmt.isTypeOnly });
      } else {
        for (const el of stmt.exportClause.elements) out.push({ name: el.name.text, line: line(el), typeOnly: stmt.isTypeOnly || el.isTypeOnly });
      }
      continue;
    }
    if (!has(stmt, ts.SyntaxKind.ExportKeyword)) continue;
    const isDefault = has(stmt, ts.SyntaxKind.DefaultKeyword);
    const declared = has(stmt, ts.SyntaxKind.DeclareKeyword);
    if (ts.isInterfaceDeclaration(stmt) || ts.isTypeAliasDeclaration(stmt)) {
      out.push({ name: stmt.name.text, line: line(stmt), typeOnly: true });
    } else if (ts.isVariableStatement(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        const names = [];
        const collect = (n) => {
          if (ts.isIdentifier(n)) names.push(n.text);
          else for (const el of n.elements) if (!ts.isOmittedExpression(el)) collect(el.name);
        };
        collect(decl.name);
        for (const name of names) out.push({ name, line: line(decl), typeOnly: declared });
      }
    } else {
      const name = isDefault ? 'default' : stmt.name ? stmt.name.text : '(anonymous)';
      out.push({ name, line: line(stmt), typeOnly: declared });
    }
  }
  return out;
}

/** The rule for a repo-relative file, or null when it is not a Next special file. */
export function ruleFor(rel, apps = nextApps()) {
  if (!EXT.test(rel) || isGenerated(rel)) return null;
  const base = path.posix.basename(rel).replace(EXT, '');
  for (const app of apps) {
    if (rel.startsWith(app.appDir + '/') && ALLOWED[base]) return { app, kind: base, allowed: ALLOWED[base] };
    if (path.posix.dirname(rel) === app.rootDir && ROOT_ALLOWED[base]) return { app, kind: base, allowed: ROOT_ALLOWED[base] };
  }
  return null;
}

/** The violations of one file's source (the unit test passes made-up paths). */
export function checkSource(rel, source, apps = nextApps()) {
  const rule = ruleFor(rel, apps);
  if (!rule) return [];
  return exportsOf(source, rel)
    .filter((e) => !e.typeOnly && !rule.allowed.includes(e.name))
    .map((e) => ({
      file: rel,
      line: e.line,
      name: e.name,
      reason: e.name === '*' ? 'a re-export of everything ("export * from") is not allowed in a Next ' + rule.kind + ' file' : 'a Next ' + rule.kind + ' file may not export "' + e.name + '" (allowed: ' + rule.allowed.join(', ') + '); move it to lib/ and import it',
    }));
}

export function checkAll() {
  const apps = nextApps();
  const violations = [];
  const checked = [];
  let typeExports = 0;
  for (const rel of repoFiles()) {
    if (!ruleFor(rel, apps)) continue;
    checked.push(rel);
    const source = fs.readFileSync(path.join(repo, rel), 'utf8');
    typeExports += exportsOf(source, rel).filter((e) => e.typeOnly).length;
    violations.push(...checkSource(rel, source, apps));
  }
  return { violations, checked, typeExports, apps };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { violations, checked, typeExports, apps } = checkAll();
  if (process.argv.includes('--list')) for (const file of checked) console.log('checked', file);
  if (violations.length > 0) {
    console.error('check:route-exports FAILED: ' + violations.length + ' export(s) that Next does not read from a route, page or layout file:');
    for (const v of violations) console.error('  ' + v.file + ':' + v.line + '  ' + v.reason);
    process.exit(1);
  }
  console.log('check:route-exports OK: ' + checked.length + ' Next files in ' + apps.length + ' apps export only what Next reads (' + typeExports + ' type-only exports, allowed)');
}
