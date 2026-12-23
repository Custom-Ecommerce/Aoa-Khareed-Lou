// Sprint 16 test setup: runs the owner's launcher (scripts/dev/dev-throwaway.mjs, local and git-ignored) with the simulated email outbox on.
//   node scripts/test/throwaway.mjs <seller-backend|seller-portal|storefront|admin-backend|admin-frontend> [dev|build|start]
//   node scripts/test/throwaway.mjs run <cwd> <command...>
// It adds only EMAIL_TRANSPORT=outbox and EMAIL_OUTBOX_DIR=<repo>/verify/outbox (git-ignored) to the environment and passes every argument on.
// With EMAIL_TRANSPORT=outbox, @markaz/notifications writes every email as <name>.html and <name>.json (to, subject, links) and never sends one:
// the transport is checked before EMAIL_PROVIDER and every key (packages/notifications/src/providers/select.ts).
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const launcher = path.join(root, 'scripts', 'dev', 'dev-throwaway.mjs');
if (!existsSync(launcher)) {
  console.error('scripts/dev/dev-throwaway.mjs is missing (the owner keeps it locally).');
  process.exit(1);
}

export const OUTBOX_ENV = { EMAIL_TRANSPORT: 'outbox', EMAIL_OUTBOX_DIR: path.join(root, 'verify', 'outbox') };

const child = spawn(process.execPath, [launcher, ...process.argv.slice(2)], { cwd: root, env: { ...process.env, ...OUTBOX_ENV }, stdio: 'inherit' });
child.on('exit', (code) => process.exit(code ?? 0));
