import { test } from "node:test";
import assert from "node:assert/strict";
import { isSameOriginRequest } from "./same-origin";

const ask = (headers: Record<string, string>) =>
  isSameOriginRequest({ headers: new Headers({ host: "seller.example.test", ...headers }), url: "http://internal:3002/api/x" });

test("the browser's own word decides first: another site, a store subdomain or another port is refused", () => {
  assert.equal(ask({ "sec-fetch-site": "same-origin", origin: "https://seller.example.test" }), true);
  assert.equal(ask({ "sec-fetch-site": "none" }), true);
  assert.equal(ask({ "sec-fetch-site": "cross-site" }), false);
  assert.equal(ask({ "sec-fetch-site": "same-site", origin: "https://some-store.example.test" }), false);
});

test("a browser without that header is judged by Origin, and a page's own request passes behind a proxy that changes the host", () => {
  assert.equal(ask({ origin: "https://seller.example.test" }), true);
  assert.equal(ask({ origin: "https://some-store.example.test" }), false);
  assert.equal(ask({ origin: "https://seller.example.test:8443" }), false);
  assert.equal(ask({ origin: "null" }), false);
  assert.equal(ask({ "sec-fetch-site": "same-origin", origin: "https://public.example.test" }), true);
});

test("a caller that is not a browser page sends neither header and passes: it has no cookie to ride on", () => {
  assert.equal(ask({}), true);
});
