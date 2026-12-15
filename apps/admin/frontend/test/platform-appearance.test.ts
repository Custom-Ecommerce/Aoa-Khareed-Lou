import { test, before, afterEach } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { getPlatformAppearance, updatePlatformAppearance } from "../lib/api/client";

// Sprint 15 phase 7B follow-up: the one-save Appearance proxy route and the client's reading of its answer. The backend is stubbed; no network.

const realFetch = globalThis.fetch;
let route: { GET: (r: NextRequest) => Promise<Response>; PUT: (r: NextRequest) => Promise<Response> };

before(async () => {
  process.env.ADMIN_BACKEND_API_URL = "http://admin.test";
  route = await import("../app/api/platform-appearance/route");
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
  return new NextRequest("http://admin.local/api/platform-appearance", {
    method,
    headers: { ...(cookie ? { cookie } : {}), ...(body === undefined ? {} : { "content-type": "application/json" }), ...headers },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
}

const setting = (value: string, extra: Record<string, unknown> = {}) => ({ value, isDefault: true, updatedAt: null, updatedBy: null, ...extra });
const PREVIEWS = { dusk: "http://localhost:3000/theme-preview/dusk", editorial: "http://localhost:3000/theme-preview/editorial", playful: "http://localhost:3000/theme-preview/playful" };
const VIEW = {
  canEdit: true,
  websiteTheme: setting("dusk"),
  accent: setting("claude"),
  font: setting("playfair"),
  platformName: setting("AoaKhareedLou", { defaultName: "AoaKhareedLou" }),
  previews: PREVIEWS,
};

test("GET goes to the backend route with the session as a bearer, and needs the session", async () => {
  const calls = stubBackend(200, VIEW);
  const response = await route.GET(req("GET"));
  assert.equal(response.status, 200);
  assert.equal(calls[0].url, "http://admin.test/api/admin/platform-appearance");
  assert.equal((calls[0].init?.headers as Record<string, string>).authorization, "Bearer tok");
  const none = stubBackend(200, VIEW);
  assert.equal((await route.GET(req("GET", undefined, ""))).status, 401);
  assert.equal(none.length, 0);
});

test("PUT is checked here, field by field: a bad value never reaches the backend, and no field at all is a clear 400", async () => {
  const calls = stubBackend(200, VIEW);
  const bad: Array<[string, unknown]> = [
    ["websiteTheme", "claude"], ["websiteTheme", 3], ["websiteTheme", null],
    ["accent", "dusk"], ["accent", "amber-minimal"], ["accent", { $ne: 1 }],
    ["font", "comic"], ["font", "classic"], ["font", ""],
    ["platformName", ""], ["platformName", "A"], ["platformName", "x".repeat(41)], ["platformName", "<b>Shop</b>"], ["platformName", "Shop {{x}}"], ["platformName", 3], ["platformName", ["Shop"]],
  ];
  for (const [field, value] of bad) {
    const response = await route.PUT(req("PUT", { websiteTheme: "editorial", accent: "caffeine", font: "lora", platformName: "Shop Name", [field]: value }));
    assert.equal(response.status, 422, field + " " + JSON.stringify(value));
    assert.equal(((await response.json()) as { issues: Array<{ path: string }> }).issues[0].path, field);
  }
  assert.equal((await route.PUT(req("PUT", { accent: "caffeine", extra: 1 }))).status, 422, "an unknown field");
  assert.equal((await route.PUT(req("PUT", "not json"))).status, 400);
  for (const body of [{}, { reason: "x" }, []]) assert.equal((await route.PUT(req("PUT", body))).status, 400, JSON.stringify(body));
  assert.equal((await route.PUT(req("PUT", { accent: "caffeine" }, ""))).status, 401);
  assert.equal(calls.length, 0);
});

test("PUT forwards only the checked fields, with the name trimmed, in ONE backend request, and refuses another origin", async () => {
  const calls = stubBackend(200, { ...VIEW, changed: ["accent", "platformName"], revalidated: true });
  const response = await route.PUT(req("PUT", { accent: "caffeine", platformName: "  Shop   Name ", websiteTheme: undefined }));
  assert.equal(response.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "http://admin.test/api/admin/platform-appearance");
  assert.equal(calls[0].init?.method, "PUT");
  assert.deepEqual(JSON.parse(String(calls[0].init?.body)), { accent: "caffeine", platformName: "Shop Name" });
  const other = stubBackend(200, VIEW);
  assert.equal((await route.PUT(req("PUT", { accent: "caffeine" }, undefined, { origin: "http://evil.example" }))).status, 403);
  assert.equal(other.length, 0);
});

test("a 403 for a non-owner, a 404 for missing settings and a 500 from the backend are passed on", async () => {
  stubBackend(403, { error: "Forbidden" });
  assert.equal((await route.PUT(req("PUT", { accent: "caffeine" }))).status, 403);
  stubBackend(404, { error: "not set up" });
  assert.equal((await route.GET(req("GET"))).status, 404);
  stubBackend(500, { error: "The changes could not be recorded and were not applied" });
  const failed = await route.PUT(req("PUT", { accent: "caffeine" }));
  assert.equal(failed.status, 500);
});

test("the client reads the answer: a missing or wrong field is an error, a save keeps `changed` and the revalidated flag", async () => {
  stubBackend(200, VIEW);
  const view = await getPlatformAppearance();
  assert.deepEqual([view.websiteTheme.value, view.accent.value, view.font.value, view.platformName.value, view.platformName.defaultName, view.canEdit], ["dusk", "claude", "playfair", "AoaKhareedLou", "AoaKhareedLou", true]);
  assert.deepEqual(view.previews, PREVIEWS);
  stubBackend(200, { ...VIEW, accent: setting("amber-minimal") });
  await assert.rejects(() => getPlatformAppearance());
  stubBackend(200, { ...VIEW, font: setting("comic") });
  await assert.rejects(() => getPlatformAppearance());
  stubBackend(200, { ...VIEW, platformName: setting("AoaKhareedLou") });
  await assert.rejects(() => getPlatformAppearance());
  stubBackend(200, { ...VIEW, canEdit: "yes" });
  await assert.rejects(() => getPlatformAppearance());
  stubBackend(200, { ...VIEW, previews: { dusk: "javascript:1" } });
  assert.equal((await getPlatformAppearance()).previews, null);
  const calls = stubBackend(200, { ...VIEW, accent: setting("caffeine", { isDefault: false }), changed: ["accent", "bogus"], revalidated: false });
  const saved = await updatePlatformAppearance({ accent: "caffeine" });
  assert.deepEqual([saved.accent.value, saved.changed, saved.revalidated], ["caffeine", ["accent"], false]);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "/api/platform-appearance");
});
