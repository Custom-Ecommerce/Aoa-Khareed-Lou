import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { middleware } from "../middleware";
import { inviteTokenFromSearch, nextAfterAuth } from "../lib/invite-view";
import { loginClearHref, loginHrefFor, safeReturnPath } from "../lib/return-path";

// BUG-S16-005 (checklist 3.6): when the session ends, signing in again returns to the page the seller was on. Only a page inside a store of this portal is ever followed.

const ID = "6b2bf4004a37759929e8a7f1";
const PAGE = `/s/${ID}/orders?status=pending&page=2`;
const read = (file: string): string => readFileSync(join(process.cwd(), ...file.split("/")), "utf8");
const locationOf = (path: string, cookie?: string): URL => {
  const res = middleware(new NextRequest("http://localhost:3002" + path, cookie ? { headers: { cookie } } : undefined));
  return new URL(res.headers.get("location") ?? "http://localhost:3002/no-redirect");
};

test("BUG-S16-005: a store page is a safe place to come back to", () => {
  for (const good of [`/s/${ID}`, `/s/${ID}/orders`, `/s/${ID}/products/${ID}`, PAGE]) {
    assert.equal(safeReturnPath(good), good);
    assert.equal(nextAfterAuth("?next=" + encodeURIComponent(good)), good);
  }
});

test("BUG-S16-005: no open redirect: anything but a store page is ignored", () => {
  for (const bad of [
    "https://evil.example/", "//evil.example", `//evil.example/s/${ID}`, `/s/${ID}//evil.example`, `/s/${ID}/../../login`, `/s/${ID}\\evil`, `/s/${ID}/orders\n`,
    `/s/${ID}/orders#x`, "/s/short", "/api/auth/logout", "/login?clear=1", "javascript:alert(1)", `/s/${ID}?q=` + "a".repeat(600), "", null, undefined, 7,
  ]) {
    assert.equal(safeReturnPath(bad), null, String(bad));
  }
  assert.equal(loginHrefFor("//evil.example"), "/login");
  assert.equal(loginClearHref("//evil.example"), "/login?clear=1");
});

test("BUG-S16-005: a return path is not mistaken for an invite on the sign-up page", () => {
  assert.equal(inviteTokenFromSearch("?next=" + encodeURIComponent(PAGE)), null);
});

test("BUG-S16-005: the middleware sends a signed-out visitor to the login with the page to come back to", () => {
  const there = locationOf(PAGE);
  assert.equal(there.pathname, "/login");
  assert.equal(nextAfterAuth(there.search), PAGE);
  assert.equal(locationOf("/").search, "", "the start page needs no return path");
});

test("BUG-S16-005: a broken session cookie and ?clear=1 keep the return path, a plain log out has none", () => {
  const broken = locationOf(PAGE, "markaz-session=broken");
  assert.equal(broken.searchParams.get("error"), "unauthorized");
  assert.equal(nextAfterAuth(broken.search), PAGE);
  assert.equal(nextAfterAuth(locationOf(loginClearHref(PAGE), "markaz-session=broken").search), PAGE);
  assert.equal(locationOf("/login?clear=1", "markaz-session=broken").search, "");
  assert.equal(locationOf("/login?clear=1&next=" + encodeURIComponent("https://evil.example/")).search, "");
});

test("BUG-S16-005: a session the server refuses mid-page keeps the return path too (page read, server render)", () => {
  assert.match(read("lib/hooks/use-dashboard-fetch.ts"), /loginClearHref\(window\.location\.pathname \+ window\.location\.search\)/);
  assert.match(read("app/(dashboard)/layout.tsx"), /redirect\(await loginClearHrefFromRequest\(\)\)/);
  assert.match(read("lib/resolve-store-page.ts"), /redirect\(await loginClearHrefFromRequest\(\)\)/);
});
