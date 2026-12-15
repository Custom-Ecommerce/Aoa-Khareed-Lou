import { test, before, afterEach } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { getPlatformName, updatePlatformName } from "../lib/api/client";

// Sprint 15 phase 7B: the platform name proxy route and the client's reading of its answer. The backend is stubbed; no network.

const realFetch = globalThis.fetch;
let route: { GET: (r: NextRequest) => Promise<Response>; PUT: (r: NextRequest) => Promise<Response> };

before(async () => {
  process.env.ADMIN_BACKEND_API_URL = "http://admin.test";
  route = await import("../app/api/platform-name/route");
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
  return new NextRequest("http://admin.local/api/platform-name", {
    method,
    headers: { ...(cookie ? { cookie } : {}), ...(body === undefined ? {} : { "content-type": "application/json" }), ...headers },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
}

const VIEW = { name: "AoaKhareedLou", defaultName: "AoaKhareedLou", isDefault: true, canEdit: true, updatedAt: null, updatedBy: null };

test("GET goes to the backend route with the session as a bearer, and needs the session", async () => {
  const calls = stubBackend(200, VIEW);
  const response = await route.GET(req("GET"));
  assert.equal(response.status, 200);
  assert.equal(calls[0].url, "http://admin.test/api/admin/platform-name");
  assert.equal((calls[0].init?.headers as Record<string, string>).authorization, "Bearer tok");
  const none = stubBackend(200, VIEW);
  assert.equal((await route.GET(req("GET", undefined, ""))).status, 401);
  assert.equal(none.length, 0);
});

test("PUT is checked here: a bad name never reaches the backend", async () => {
  const calls = stubBackend(200, VIEW);
  for (const name of ["", " ", "A", "x".repeat(41), "<b>Shop</b>", "Shop {{x}}", "!!!", 3, null, ["Shop"], { $ne: 1 }]) {
    const response = await route.PUT(req("PUT", { name }));
    assert.equal(response.status, 422, JSON.stringify(name));
    assert.equal(((await response.json()) as { issues: Array<{ path: string }> }).issues[0].path, "name");
  }
  assert.equal((await route.PUT(req("PUT", "not json"))).status, 400);
  assert.equal((await route.PUT(req("PUT", { name: "Shop Name" }, ""))).status, 401);
  assert.equal(calls.length, 0);
});

test("PUT forwards only the trimmed name (an extra field is dropped) and refuses another origin", async () => {
  const calls = stubBackend(200, { ...VIEW, name: "Shop Name", isDefault: false, revalidated: true });
  const response = await route.PUT(req("PUT", { name: "  Shop   Name ", updatedBy: "someone", canEdit: true }));
  assert.equal(response.status, 200);
  assert.equal(calls[0].url, "http://admin.test/api/admin/platform-name");
  assert.equal(calls[0].init?.method, "PUT");
  assert.deepEqual(JSON.parse(String(calls[0].init?.body)), { name: "Shop Name" });
  const other = stubBackend(200, VIEW);
  assert.equal((await route.PUT(req("PUT", { name: "Shop Name" }, undefined, { origin: "http://evil.example" }))).status, 403);
  assert.equal(other.length, 0);
});

test("a 403 for a non-owner and a 404 for missing settings are passed on", async () => {
  stubBackend(403, { error: "Forbidden" });
  assert.equal((await route.PUT(req("PUT", { name: "Shop Name" }))).status, 403);
  stubBackend(404, { error: "not set up" });
  assert.equal((await route.GET(req("GET"))).status, 404);
});

test("the client reads the answer: a missing field is an error, a save keeps the revalidated flag", async () => {
  stubBackend(200, VIEW);
  const view = await getPlatformName();
  assert.deepEqual([view.name, view.defaultName, view.isDefault, view.canEdit], ["AoaKhareedLou", "AoaKhareedLou", true, true]);
  stubBackend(200, { ...VIEW, name: 5 });
  await assert.rejects(() => getPlatformName());
  stubBackend(200, { ...VIEW, canEdit: "yes" });
  await assert.rejects(() => getPlatformName());
  const calls = stubBackend(200, { ...VIEW, name: "Shop Name", isDefault: false, revalidated: false });
  const saved = await updatePlatformName("Shop Name");
  assert.deepEqual([saved.name, saved.revalidated], ["Shop Name", false]);
  assert.equal(calls.length, 1);
});
