/*
 * S12-B7: the storefront's fetch cache, kept tidy. The time window in the key of every cached backend read (S12-B6) means a URL that is visited gets a NEW cache file
 * in each minute it is visited, and Next.js on a self-hosted server never deletes the old ones. A file whose window is over can never be read again, so it is safe to
 * remove. This deletes the files of `.next/cache/fetch-cache` that were last written more than 30 minutes ago, every 10 minutes.
 *
 * Self-hosted only: with VERCEL set there is no local cache folder, so nothing starts. FETCH_CACHE_CLEANUP=off switches it off. It never throws: a failure is logged ONCE
 * (the first time) and the next run tries again quietly.
 */
import { readdir, stat, unlink } from "node:fs/promises";
import { join } from "node:path";

export const FETCH_CACHE_MAX_AGE_MS = 30 * 60 * 1000;
export const FETCH_CACHE_CLEANUP_INTERVAL_MS = 10 * 60 * 1000;

/** The file operations, so a test can make one of them fail. */
export interface FetchCacheFs {
  readdir: (dir: string) => Promise<string[]>;
  stat: (path: string) => Promise<{ isFile: () => boolean; mtimeMs: number }>;
  unlink: (path: string) => Promise<void>;
}

const realFs: FetchCacheFs = { readdir: (dir) => readdir(dir), stat: (path) => stat(path), unlink: (path) => unlink(path) };

export interface CleanResult {
  deleted: number;
  kept: number;
  /** Files that could not be read or deleted this time (left alone). */
  failed: number;
  /** The first error of the run, if any. */
  firstError: unknown;
}

/**
 * One pass over the folder. A missing folder is not an error (nothing has been cached yet). A file that cannot be read or deleted is left alone and counted, and the
 * rest of the folder is still done. Only regular files are touched, and only ones older than `maxAgeMs`.
 */
export async function cleanFetchCache(dir: string, options: { now?: number; maxAgeMs?: number; fs?: FetchCacheFs } = {}): Promise<CleanResult> {
  const fs = options.fs ?? realFs;
  const cutoff = (options.now ?? Date.now()) - (options.maxAgeMs ?? FETCH_CACHE_MAX_AGE_MS);
  const result: CleanResult = { deleted: 0, kept: 0, failed: 0, firstError: undefined };
  let names: string[];
  try {
    names = await fs.readdir(dir);
  } catch (error) {
    if ((error as NodeJS.ErrnoException)?.code === "ENOENT") return result;
    result.failed += 1;
    result.firstError = error;
    return result;
  }
  for (const name of names) {
    const path = join(dir, name);
    try {
      const info = await fs.stat(path);
      if (!info.isFile()) continue;
      if (info.mtimeMs >= cutoff) {
        result.kept += 1;
        continue;
      }
      await fs.unlink(path);
      result.deleted += 1;
    } catch (error) {
      // A file another process removed first is fine; anything else is left alone.
      if ((error as NodeJS.ErrnoException)?.code === "ENOENT") continue;
      result.failed += 1;
      result.firstError ??= error;
    }
  }
  return result;
}

const OFF_VALUES = new Set(["off", "false", "0", "no", "disabled"]);

/** Whether the clean-up should run for this environment: self-hosted, and not switched off. */
export function fetchCacheCleanupEnabled(env: Record<string, string | undefined>): boolean {
  if (env.VERCEL) return false;
  return !OFF_VALUES.has((env.FETCH_CACHE_CLEANUP ?? "").trim().toLowerCase());
}

export interface StartOptions {
  env: Record<string, string | undefined>;
  /** The folder; default `<cwd>/.next/cache/fetch-cache`. */
  dir?: string;
  intervalMs?: number;
  maxAgeMs?: number;
  fs?: FetchCacheFs;
  log?: (message: string) => void;
}

/**
 * Starts the periodic clean-up and returns a function that stops it, or null when it does not apply (Vercel, or switched off). The timer does not keep the process
 * alive. A run that fails is logged once for the life of the process.
 */
export function startFetchCacheCleanup(options: StartOptions): (() => void) | null {
  if (!fetchCacheCleanupEnabled(options.env)) return null;
  const dir = options.dir ?? join(process.cwd(), ".next", "cache", "fetch-cache");
  const log = options.log ?? ((message: string) => console.error(message));
  let logged = false;
  let running = false;
  const run = async (): Promise<void> => {
    if (running) return;
    running = true;
    try {
      const result = await cleanFetchCache(dir, { ...(options.maxAgeMs === undefined ? {} : { maxAgeMs: options.maxAgeMs }), ...(options.fs === undefined ? {} : { fs: options.fs }) });
      if (result.firstError !== undefined) throw result.firstError;
    } catch (error) {
      if (!logged) {
        logged = true;
        const code = (error as NodeJS.ErrnoException)?.code;
        log("[storefront] the fetch cache clean-up could not finish" + (code ? " (" + code + ")" : "") + "; it will try again and will not log this again.");
      }
    } finally {
      running = false;
    }
  };
  void run();
  const timer = setInterval(() => void run(), options.intervalMs ?? FETCH_CACHE_CLEANUP_INTERVAL_MS);
  timer.unref();
  return () => clearInterval(timer);
}
