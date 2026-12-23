// Sprint 13 B5: the workspace map shared by the guard-rail scripts (check-boundaries, check-route-exports, check-file-size).
// A workspace is a folder with a package.json that pnpm-workspace.yaml covers: apps/** (kind "app"), packages/* (kind "package"), themes/* (kind "theme").
// Files are the ones git knows plus new untracked files that are not ignored, so a file that was just written is checked too.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export const CODE_FILE = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/;

let fileCache = null;
/** Every tracked file and every untracked, not ignored file, as repo-relative paths with forward slashes. */
export function repoFiles() {
  if (!fileCache) {
    const out = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], { cwd: repo, maxBuffer: 256 * 1024 * 1024 }).toString('utf8');
    // A tracked file deleted in the working tree is still listed by --cached; skip it.
    fileCache = [...new Set(out.split('\0').filter(Boolean))].filter((file) => fs.existsSync(path.join(repo, file)));
  }
  return fileCache;
}

let workspaceCache = null;
/** @returns {{ dir: string, name: string, kind: 'app' | 'package' | 'theme' }[]} longest dir first, so the first match is the owner. */
export function workspaces() {
  if (!workspaceCache) {
    workspaceCache = repoFiles()
      .filter((file) => /^(apps\/.+|packages\/[^/]+|themes\/[^/]+)\/package\.json$/.test(file) && !file.includes('/node_modules/'))
      .map((file) => {
        const dir = path.posix.dirname(file);
        const name = JSON.parse(fs.readFileSync(path.join(repo, file), 'utf8')).name;
        const kind = dir.startsWith('apps/') ? 'app' : dir.startsWith('packages/') ? 'package' : 'theme';
        return { dir, name, kind };
      })
      .sort((a, b) => b.dir.length - a.dir.length);
  }
  return workspaceCache;
}

/** The workspace that owns a repo-relative path, or null (root tooling such as scripts/). */
export function ownerOf(relPath) {
  return workspaces().find((ws) => relPath === ws.dir || relPath.startsWith(ws.dir + '/')) ?? null;
}

/** Build output and installed code are never checked. */
export function isGenerated(relPath) {
  return /(^|\/)(node_modules|\.next|\.turbo|dist|build|coverage|\.expo|android|ios)\//.test(relPath) || relPath.endsWith('.d.ts') || relPath.endsWith('.d.mts');
}
