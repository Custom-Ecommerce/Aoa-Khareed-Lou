/*
 * S12-B6 (D12): the time window in the key of every cached backend read. A model of Next.js's fetch cache (key = address + headers, kept for `revalidate`
 * seconds, served stale ONCE after that and refreshed behind, dropped by tag) stands in for the real one; the backend changes a price, a stock figure and a theme and the
 * purge call is never made (it "failed"). From packages/storefront-data run:  npx tsx test/cache-window.check.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CACHE_WINDOW_HEADER, CACHE_WINDOW_SECONDS, cacheWindow, storeTags } from "@markaz/platform-kit/cache-tags";
import { createRemoteTransport } from "../src/transport/remote";

const STORE = "65a000000000000000000011";
const realNow = Date.now;
let clock = Date.UTC(2026, 11, 22, 10, 0, 0);
Date.now = () => clock;
const at = (seconds: number) => (clock = Date.UTC(2026, 11, 22, 10, 0, 0) + seconds * 1000);

/** What the backend holds right now. Changing it is "the seller edited it"; no purge is made. */
const backend = { price: 1000, stock: 9, theme: "rang" };

interface Entry {
  body: string;
  at: number;
  revalidate: number;
  tags: string[];
}

/** Next's fetch cache in miniature, including its habit of serving an expired copy once and refreshing behind. */
function nextLikeCache() {
  const entries = new Map<string, Entry>();
  const refreshing: Array<() => void> = [];
  const log: Array<{ url: string; window: string | undefined; hit: boolean }> = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit & { next?: { revalidate: number; tags: string[] } }) => {
    const url = String(input);
    const headers = new Headers(init?.headers);
    const window = headers.get(CACHE_WINDOW_HEADER) ?? undefined;
    const fresh = () => JSON.stringify({ price: backend.price, stock: backend.stock, theme: backend.theme });
    if (!init?.next) {
      log.push({ url, window, hit: false });
      return new Response(fresh(), { status: 200 });
    }
    const key = url + "|" + [...headers.entries()].filter(([name]) => name !== "accept").sort().join(",");
    const entry = entries.get(key);
    const age = (clock - (entry?.at ?? 0)) / 1000;
    if (entry && age < entry.revalidate) {
      log.push({ url, window, hit: true });
      return new Response(entry.body, { status: 200 });
    }
    if (entry) {
      // Expired: the old copy is answered once, and a new one is read behind it.
      log.push({ url, window, hit: true });
      refreshing.push(() => entries.set(key, { body: fresh(), at: clock, revalidate: init.next!.revalidate, tags: init.next!.tags }));
      return new Response(entry.body, { status: 200 });
    }
    log.push({ url, window, hit: false });
    const body = fresh();
    entries.set(key, { body, at: clock, revalidate: init.next.revalidate, tags: init.next.tags });
    return new Response(body, { status: 200 });
  }) as typeof fetch;
  return { fetchImpl, log, entries, settle: () => refreshing.splice(0).forEach((run) => run()) };
}

/** What a page would be given: the raw body the cache answered for one catalog read. */
async function served(client: ReturnType<typeof createRemoteTransport>, cache: ReturnType<typeof nextLikeCache>, read: "product" | "products" | "categories") {
  const before = cache.log.length;
  const work = read === "product" ? client.getProduct("blue-shirt") : read === "products" ? client.getProducts() : client.listCategories!();
  await work.catch(() => undefined);
  assert.equal(cache.log.length, before + 1, "one backend request per read");
  const entry = [...cache.entries.values()].at(-1);
  return { window: cache.log.at(-1)!.window, hit: cache.log.at(-1)!.hit, entry };
}

const checks: Array<[string, () => void | Promise<void>]> = [];
const check = (name: string, run: () => void | Promise<void>): void => {
  checks.push([name, run]);
};

check("the window is floor(seconds / 60) and moves on the minute", () => {
  assert.equal(CACHE_WINDOW_SECONDS, 60);
  assert.equal(cacheWindow(0), 0);
  assert.equal(cacheWindow(59_999), 0);
  assert.equal(cacheWindow(60_000), 1);
  assert.equal(cacheWindow(Date.UTC(2026, 11, 22, 10, 0, 59)), cacheWindow(Date.UTC(2026, 11, 22, 10, 0, 0)));
  assert.equal(cacheWindow(Date.UTC(2026, 11, 22, 10, 1, 0)), cacheWindow(Date.UTC(2026, 11, 22, 10, 0, 0)) + 1);
});

check("every cached read carries the window; a preview and an uncached read carry none", async () => {
  at(0);
  const cache = nextLikeCache();
  const live = createRemoteTransport({ baseUrl: "http://seller.test", storeId: STORE, fetchImpl: cache.fetchImpl });
  await Promise.all([live.getProduct("blue-shirt"), live.getProducts(), live.listCategories!()].map((work) => work.catch(() => undefined)));
  assert.equal(cache.log.length, 3);
  for (const call of cache.log) assert.equal(call.window, String(cacheWindow()), call.url);

  const previewCache = nextLikeCache();
  const preview = createRemoteTransport({ baseUrl: "http://seller.test", storeId: STORE, previewToken: "a.b.c", fetchImpl: previewCache.fetchImpl });
  await Promise.all([preview.getProduct("blue-shirt"), preview.getProducts()].map((work) => work.catch(() => undefined)));
  for (const call of previewCache.log) assert.equal(call.window, undefined, "a preview has no window: it is never cached");

  const quoteCache = nextLikeCache();
  const shopper = createRemoteTransport({ baseUrl: "http://seller.test", storeId: STORE, clientIp: "203.0.113.5", fetchImpl: quoteCache.fetchImpl });
  await shopper.quoteCart({ lines: [] }).catch(() => undefined);
  await shopper.getProductsByIds(["p1"]).catch(() => undefined);
  for (const call of quoteCache.log) assert.equal(call.window, undefined, "the quote and favourites are never cached");
});

check("a price, a stock figure and a theme changed with NO purge show within 60 seconds", async () => {
  backend.price = 1000;
  backend.stock = 9;
  backend.theme = "rang";
  at(0);
  const cache = nextLikeCache();
  const client = createRemoteTransport({ baseUrl: "http://seller.test", storeId: STORE, fetchImpl: cache.fetchImpl });
  for (const read of ["product", "products", "categories"] as const) await served(client, cache, read);
  const first = [...cache.entries.values()].map((entry) => JSON.parse(entry.body));
  for (const copy of first) assert.deepEqual(copy, { price: 1000, stock: 9, theme: "rang" });

  // The seller edits all three. The purge call fails: it is never made.
  backend.price = 1200;
  backend.stock = 0;
  backend.theme = "noor";

  // Still inside the minute: the shopper may see the old copy (the bound is 60 s), and it is a cache hit.
  at(30);
  for (const read of ["product", "products", "categories"] as const) assert.equal((await served(client, cache, read)).hit, true);

  // The minute has turned: a copy from the older window is a miss and is read again BEFORE the page renders.
  at(61);
  for (const read of ["product", "products", "categories"] as const) {
    const result = await served(client, cache, read);
    assert.equal(result.hit, false, read + ": a new window is a miss");
    assert.deepEqual(JSON.parse(result.entry!.body), { price: 1200, stock: 0, theme: "noor" }, read + ": the new value");
  }
});

check("the same change WITHOUT the window shows the old copy long after 60 seconds (the problem this fixes)", async () => {
  backend.price = 1000;
  at(0);
  const cache = nextLikeCache();
  // A read built the old way: same key all day.
  const old = async () => {
    const response = await cache.fetchImpl("http://seller.test/products?limit=48", { next: { revalidate: 600, tags: [storeTags.products(STORE)] } } as RequestInit);
    return (await response.json()) as { price: number };
  };
  assert.equal((await old()).price, 1000);
  backend.price = 1200;
  at(300);
  assert.equal((await old()).price, 1000, "five minutes later, still the old price");
  at(601);
  assert.equal((await old()).price, 1000, "and once more after the limit, because the expired copy is served once");
});

check("a purge still drops the current window's copy at once (tags are untouched)", async () => {
  at(0);
  const cache = nextLikeCache();
  const client = createRemoteTransport({ baseUrl: "http://seller.test", storeId: STORE, fetchImpl: cache.fetchImpl });
  await served(client, cache, "products");
  const tags = [...cache.entries.values()].flatMap((entry) => entry.tags);
  assert.ok(tags.includes(storeTags.products(STORE)) && tags.includes(storeTags.static(STORE)), "the same tags as before");
});

check("the store record (and so the theme) is read with the window too, and only when it is cached", () => {
  const source = readFileSync(join(process.cwd(), "..", "..", "apps", "storefront", "lib", "api", "client.ts"), "utf8").replace(/\r\n/g, "\n");
  assert.match(source, /\.\.\.\(next \? \{ \[CACHE_WINDOW_HEADER\]: String\(cacheWindow\(\)\) \} : \{\}\)/);
  assert.match(source, /\.\.\.\(next \? \{ next \} : \{ cache: "no-store" as const \}\)/, "an uncached read is still no-store");
});

(async () => {
  let failed = 0;
  for (const [name, run] of checks) {
    try {
      await run();
      console.log("ok   " + name);
    } catch (error) {
      failed += 1;
      console.log("FAIL " + name);
      console.log(error instanceof Error ? error.stack : String(error));
    }
  }
  Date.now = realNow;
  console.log(checks.length - failed + " of " + checks.length + " checks passed");
  process.exit(failed === 0 ? 0 : 1);
})();
