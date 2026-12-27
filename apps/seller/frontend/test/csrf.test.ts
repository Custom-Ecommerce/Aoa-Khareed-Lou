import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { NextRequest } from "next/server";

// BUG-S16-069: SameSite=Lax does not stop a page on a store subdomain (the same site), and a text/plain POST needs no preflight, so every write of the portal
// asks whether the request came from the portal itself. This test finds the routes by itself: a new write route without the check fails here.

const API = join(process.cwd(), "app", "api");
const routes = (readdirSync(API, { recursive: true }) as string[]).filter((file) => /(^|[\\/])route\.ts$/.test(file)).map((file) => join(API, file));
const WRITES = ["POST", "PUT", "PATCH", "DELETE"] as const;
// An id for every name; [action] needs a real action, or the route answers 404 by itself.
const paramsFor = (file: string) => ({ ...Object.fromEntries([...file.matchAll(/\[(\w+)\]/g)].map((m) => [m[1], "65a000000000000000000001"])), ...(file.includes("[action]") ? { action: file.includes("tickets") ? "reply" : "resend" } : {}) });

function request(method: string, headers: Record<string, string>): NextRequest {
  return new NextRequest("http://localhost:3002/api/x?storeId=65a000000000000000000001", {
    method,
    body: "{}",
    headers: { host: "localhost:3002", cookie: "markaz-session=a.b.c", "content-type": "text/plain", ...headers },
  });
}

test("BUG-S16-069: every write route of the portal refuses a request from another origin, before anything reaches the backend", async () => {
  const realFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async () => { calls += 1; return Response.json({}); }) as typeof fetch;
  const open: string[] = [];
  let checked = 0;
  try {
    for (const file of routes) {
      const handlers = (await import(pathToFileURL(file).href)) as Record<string, unknown>;
      for (const method of WRITES) {
        const handler = handlers[method] as ((req: NextRequest, ctx: unknown) => Promise<Response>) | undefined;
        if (!handler) continue;
        checked += 1;
        const res = await handler(request(method, { origin: "http://some-store.localhost:3000", "sec-fetch-site": "same-site" }), { params: Promise.resolve(paramsFor(file)) });
        if (res.status !== 403 || (res.headers.get("set-cookie") ?? "") !== "") open.push(`${method} ${relative(API, file)} ${res.status}`);
      }
    }
  } finally {
    globalThis.fetch = realFetch;
  }
  assert.ok(checked > 80, `only ${checked} write handlers were found`);
  assert.deepEqual(open, []);
  assert.equal(calls, 0, "nothing was forwarded");
});

test("BUG-S16-069: signing out by a link on another site is refused too, the portal's own button works", async () => {
  const { GET, POST } = await import("../app/api/auth/logout/route");
  assert.equal(GET(request("POST", { "sec-fetch-site": "cross-site" })).status, 403);
  const own = POST(request("POST", { origin: "http://localhost:3002", "sec-fetch-site": "same-origin" }));
  assert.equal(own.status, 303);
  assert.match(own.headers.get("set-cookie") ?? "", /markaz-session=;/);
});

test("BUG-S16-071: the portal sends the security headers, keeps the camera for the counter's scanner, and is not for search engines", async () => {
  const config = (await import(pathToFileURL(join(process.cwd(), "next.config.mjs")).href)).default as { poweredByHeader?: boolean; headers(): Promise<{ source: string; headers: { key: string; value: string }[] }[]> };
  const all = new Map((await config.headers()).find((rule) => rule.source === "/:path*")?.headers.map((h) => [h.key, h.value]));
  assert.equal(config.poweredByHeader, false);
  assert.equal(all.get("X-Content-Type-Options"), "nosniff");
  assert.equal(all.get("X-Frame-Options"), "SAMEORIGIN");
  assert.match(all.get("Strict-Transport-Security") ?? "", /^max-age=63072000/);
  assert.match(all.get("Content-Security-Policy") ?? "", /frame-ancestors 'self'.*object-src 'none'/);
  assert.match(all.get("Permissions-Policy") ?? "", /camera=\(self\)/);
  assert.equal(all.get("X-Robots-Tag"), "noindex, nofollow");
  assert.match(readFileSync(join(process.cwd(), "app", "layout.tsx"), "utf8"), /robots: \{ index: false, follow: false \}/);
});
