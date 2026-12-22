import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, utimes, readdir, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  FETCH_CACHE_CLEANUP_INTERVAL_MS,
  FETCH_CACHE_MAX_AGE_MS,
  cleanFetchCache,
  fetchCacheCleanupEnabled,
  startFetchCacheCleanup,
  type FetchCacheFs,
} from "./fetch-cache-cleanup";

const MINUTE = 60 * 1000;
const NOW = Date.UTC(2026, 11, 22, 12, 0, 0);

async function folder(): Promise<string> {
  return mkdtemp(join(tmpdir(), "mz-fetch-cache-"));
}
async function file(dir: string, name: string, ageMinutes: number): Promise<void> {
  const path = join(dir, name);
  await writeFile(path, "{}");
  const when = new Date(NOW - ageMinutes * MINUTE);
  await utimes(path, when, when);
}

describe("S12-B7: the fetch cache clean-up", () => {
  it("is 30 minutes old and every 10 minutes", () => {
    assert.equal(FETCH_CACHE_MAX_AGE_MS, 30 * MINUTE);
    assert.equal(FETCH_CACHE_CLEANUP_INTERVAL_MS, 10 * MINUTE);
  });

  it("deletes an old file and keeps a young one (on a real temporary folder)", async () => {
    const dir = await folder();
    try {
      await file(dir, "old-entry", 45);
      await file(dir, "just-over", 31);
      await file(dir, "young-entry", 5);
      await file(dir, "fresh-entry", 0);
      const result = await cleanFetchCache(dir, { now: NOW });
      assert.deepEqual([result.deleted, result.kept, result.failed], [2, 2, 0]);
      assert.deepEqual((await readdir(dir)).sort(), ["fresh-entry", "young-entry"]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("leaves a folder inside the folder alone, however old", async () => {
    const dir = await folder();
    try {
      await mkdir(join(dir, "sub"));
      const when = new Date(NOW - 90 * MINUTE);
      await utimes(join(dir, "sub"), when, when);
      const result = await cleanFetchCache(dir, { now: NOW });
      assert.equal(result.deleted, 0);
      assert.deepEqual(await readdir(dir), ["sub"]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("a missing folder is not an error", async () => {
    const dir = join(await folder(), "does-not-exist");
    const result = await cleanFetchCache(dir, { now: NOW });
    assert.deepEqual([result.deleted, result.kept, result.failed, result.firstError], [0, 0, 0, undefined]);
  });

  it("a file that cannot be read or deleted is left alone and the rest are still done", async () => {
    const names = ["a-old", "b-unreadable", "c-undeletable", "d-old"];
    const present = new Set(names);
    const fs: FetchCacheFs = {
      readdir: async () => names,
      stat: async (path) => {
        if (path.endsWith("b-unreadable")) throw Object.assign(new Error("EACCES"), { code: "EACCES" });
        return { isFile: () => true, mtimeMs: NOW - 60 * MINUTE };
      },
      unlink: async (path) => {
        if (path.endsWith("c-undeletable")) throw Object.assign(new Error("EPERM"), { code: "EPERM" });
        present.delete(path.split(/[\\/]/).pop()!);
      },
    };
    const result = await cleanFetchCache("any", { now: NOW, fs });
    assert.deepEqual([result.deleted, result.failed], [2, 2]);
    assert.equal((result.firstError as { code: string }).code, "EACCES");
    assert.deepEqual([...present].sort(), ["b-unreadable", "c-undeletable"]);
  });

  it("a file another process removed first is not a failure", async () => {
    const fs: FetchCacheFs = {
      readdir: async () => ["gone"],
      stat: async () => ({ isFile: () => true, mtimeMs: 0 }),
      unlink: async () => {
        throw Object.assign(new Error("ENOENT"), { code: "ENOENT" });
      },
    };
    const result = await cleanFetchCache("any", { now: NOW, fs });
    assert.deepEqual([result.deleted, result.failed], [0, 0]);
  });

  it("does nothing on Vercel and when switched off; runs otherwise", () => {
    assert.equal(fetchCacheCleanupEnabled({ VERCEL: "1" }), false);
    for (const off of ["off", "OFF", "false", "0", " no "]) assert.equal(fetchCacheCleanupEnabled({ FETCH_CACHE_CLEANUP: off }), false, off);
    assert.equal(fetchCacheCleanupEnabled({}), true);
    assert.equal(fetchCacheCleanupEnabled({ FETCH_CACHE_CLEANUP: "on" }), true);
    assert.equal(startFetchCacheCleanup({ env: { VERCEL: "1" } }), null);
    assert.equal(startFetchCacheCleanup({ env: { FETCH_CACHE_CLEANUP: "off" } }), null);
  });

  it("when started it cleans, repeats, and stops", async () => {
    const dir = await folder();
    try {
      await writeFile(join(dir, "old"), "{}");
      const old = new Date(Date.now() - 2 * 60 * MINUTE);
      await utimes(join(dir, "old"), old, old);
      const stop = startFetchCacheCleanup({ env: {}, dir, intervalMs: 20 });
      assert.equal(typeof stop, "function");
      await new Promise((r) => setTimeout(r, 120));
      assert.deepEqual(await readdir(dir), [], "the old file is gone");
      await writeFile(join(dir, "old2"), "{}");
      await utimes(join(dir, "old2"), old, old);
      await new Promise((r) => setTimeout(r, 120));
      assert.deepEqual(await readdir(dir), [], "a later run cleans again");
      stop!();
      await writeFile(join(dir, "old3"), "{}");
      await utimes(join(dir, "old3"), old, old);
      await new Promise((r) => setTimeout(r, 120));
      assert.deepEqual(await readdir(dir), ["old3"], "stopped: no more runs");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it("an error never escapes, and is logged once however many runs fail", async () => {
    const logs: string[] = [];
    const fs: FetchCacheFs = {
      readdir: async () => {
        throw Object.assign(new Error("EIO"), { code: "EIO" });
      },
      stat: async () => ({ isFile: () => true, mtimeMs: 0 }),
      unlink: async () => undefined,
    };
    const stop = startFetchCacheCleanup({ env: {}, dir: "x", intervalMs: 15, fs, log: (m) => logs.push(m) });
    await new Promise((r) => setTimeout(r, 150));
    stop!();
    assert.equal(logs.length, 1);
    assert.match(logs[0]!, /could not finish \(EIO\)/);
    assert.equal(logs[0]!.includes("Error"), false, "no stack, no path");
  });
});
