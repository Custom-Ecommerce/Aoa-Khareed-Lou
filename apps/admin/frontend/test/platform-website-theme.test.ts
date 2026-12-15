import { test, before, afterEach } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { WEBSITE_THEME_IDS } from "@markaz/design-tokens";
import { getPlatformWebsiteTheme, updatePlatformWebsiteTheme } from "../lib/api/client";

// Sprint 15 phase 7: the website theme proxy route and the client's reading of its answer. The backend is stubbed; no network.

const realFetch = globalThis.fetch;
let route: { GET: (r: NextRequest) => Promise<Response>; PUT: (r: NextRequest) => Promise<Response> };

before(async () => {
  process.env.ADMIN_BACKEND_API_URL = "http://admin.test";
  route = await import("../app/api/platform-website-theme/route");
});

afterEach(() => {
  globalThis.fetch = realFetch;
});

type Call = { url: string; init: RequestInit | undefined };

function stubBackend(status: number, payload: unknown): Call[] {
  const calls: Call[] = [];
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    return new Response(JSON.stringify(payload), { status, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  return calls;
}

function req(method: string, body?: unknown, cookie = "markaz-admin-session=tok", headers: Record<string, string> = {}): NextRequest {
  return new NextRequest("http://admin.local/api/platform-website-theme", {
    method,
    headers: { ...(cookie ? { cookie } : {}), ...(body === undefined ? {} : { "content-type": "application/json" }), ...headers },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
}

const VIEW = { theme: "dusk", isDefault: true, canEdit: true, updatedAt: null, updatedBy: null, previews: Object.fromEntries(WEBSITE_THEME_IDS.map((id) => [id, `https://site.test/theme-preview/${id}`])) };

test("GET goes to the backend route with the session as a bearer, and needs the session", async () => {
  const calls = stubBackend(200, VIEW);
  const response = await route.GET(req("GET"));
  assert.equal(response.status, 200);
  assert.equal(calls[0].url, "http://admin.test/api/admin/platform-website-theme");
  assert.equal((calls[0].init?.headers as Record<string, string>).authorization, "Bearer tok");
  const none = stubBackend(200, VIEW);
  assert.equal((await route.GET(req("GET", undefined, ""))).status, 401);
  assert.equal(none.length, 0);
});

test("PUT is checked here: only the three ids pass, and a bad one never reaches the backend", async () => {
  const calls = stubBackend(200, VIEW);
  for (const theme of ["Dusk", "claude", "concept-a", "", 3, null, ["dusk"], { $ne: 1 }]) {
    const response = await route.PUT(req("PUT", { theme }));
    assert.equal(response.status, 422, JSON.stringify(theme));
    assert.equal(((await response.json()) as { issues: Array<{ path: string }> }).issues[0].path, "theme");
  }
  assert.equal((await route.PUT(req("PUT", "not json"))).status, 400);
  assert.equal((await route.PUT(req("PUT", { theme: "dusk" }, ""))).status, 401);
  assert.equal(calls.length, 0);
});

test("PUT forwards only the theme (an extra field such as updatedBy is dropped) and refuses another origin", async () => {
  const calls = stubBackend(200, { ...VIEW, theme: "playful", isDefault: false, revalidated: true });
  const response = await route.PUT(req("PUT", { theme: "playful", updatedBy: "someone", canEdit: true }));
  assert.equal(response.status, 200);
  assert.equal(calls[0].url, "http://admin.test/api/admin/platform-website-theme");
  assert.equal(calls[0].init?.method, "PUT");
  assert.deepEqual(JSON.parse(String(calls[0].init?.body)), { theme: "playful" });
  const other = stubBackend(200, VIEW);
  assert.equal((await route.PUT(req("PUT", { theme: "dusk" }, undefined, { origin: "http://evil.example" }))).status, 403);
  assert.equal(other.length, 0);
});

test("a 403 for a non-owner and a 404 for missing settings are passed on", async () => {
  stubBackend(403, { error: "Forbidden" });
  assert.equal((await route.PUT(req("PUT", { theme: "editorial" }))).status, 403);
  stubBackend(404, { error: "not set up" });
  assert.equal((await route.GET(req("GET"))).status, 404);
});

test("the client reads the answer: unknown theme or a missing flag is an error; preview links are kept only when all three are web addresses", async () => {
  stubBackend(200, VIEW);
  const view = await getPlatformWebsiteTheme();
  assert.deepEqual([view.theme, view.isDefault, view.canEdit], ["dusk", true, true]);
  assert.equal(view.previews?.editorial, "https://site.test/theme-preview/editorial");

  stubBackend(200, { ...VIEW, previews: { dusk: "https://site.test/a", editorial: "javascript:alert(1)", playful: "https://site.test/c" } });
  assert.equal((await getPlatformWebsiteTheme()).previews, null);
  stubBackend(200, { ...VIEW, previews: null });
  assert.equal((await getPlatformWebsiteTheme()).previews, null);

  stubBackend(200, { ...VIEW, theme: "night" });
  await assert.rejects(() => getPlatformWebsiteTheme());
  stubBackend(200, { ...VIEW, canEdit: "yes" });
  await assert.rejects(() => getPlatformWebsiteTheme());

  const calls = stubBackend(200, { ...VIEW, theme: "editorial", isDefault: false, revalidated: false });
  const saved = await updatePlatformWebsiteTheme("editorial");
  assert.deepEqual([saved.theme, saved.revalidated], ["editorial", false]);
  assert.equal(calls.length, 1);
});
