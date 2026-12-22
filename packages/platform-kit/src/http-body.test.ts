import { test } from "node:test";
import assert from "node:assert/strict";
import { readRequestJson } from "./http-body";

const req = (body?: string, headers: Record<string, string> = {}): Request =>
  new Request("http://localhost/x", { method: "POST", body, headers: { "content-type": "application/json", ...headers } });

test("without a cap the body is read with json(): broken or empty JSON is invalid_json, any JSON value is returned", async () => {
  assert.deepEqual(await readRequestJson(req("{oops")), { ok: false, reason: "invalid_json" });
  assert.deepEqual(await readRequestJson(req("")), { ok: false, reason: "invalid_json" });
  assert.deepEqual(await readRequestJson(req()), { ok: false, reason: "invalid_json" });
  assert.deepEqual(await readRequestJson(req("[1]")), { ok: true, value: [1] });
  assert.deepEqual(await readRequestJson(req("null")), { ok: true, value: null });
  assert.deepEqual(await readRequestJson(req('{"a":1}')), { ok: true, value: { a: 1 } });
});

test("a read failure without a cap is invalid_json, never thrown", async () => {
  const broken = { json: async () => { throw new TypeError("Body is unusable"); }, text: async () => "", headers: new Headers() };
  assert.deepEqual(await readRequestJson(broken), { ok: false, reason: "invalid_json" });
});

test("requireObject refuses null, arrays and plain values after a good parse", async () => {
  for (const body of ["null", "[1]", '"x"', "12", "true"]) {
    assert.deepEqual(await readRequestJson(req(body), { requireObject: true }), { ok: false, reason: "not_object" }, body);
  }
  assert.deepEqual(await readRequestJson(req("{oops"), { requireObject: true }), { ok: false, reason: "invalid_json" });
  assert.deepEqual(await readRequestJson(req("{}"), { requireObject: true }), { ok: true, value: {} });
});

test("a cap counts the characters of the text; the declared length is checked only when asked", async () => {
  const atCap = '"' + "x".repeat(8) + '"'; // 10 characters
  assert.deepEqual(await readRequestJson(req(atCap), { maxChars: 10 }), { ok: true, value: "x".repeat(8) });
  assert.deepEqual(await readRequestJson(req(atCap + " "), { maxChars: 10 }), { ok: false, reason: "too_large" });
  const declared = req("{}", { "content-length": "11" });
  assert.deepEqual(await readRequestJson(declared, { maxChars: 10 }), { ok: true, value: {} });
  assert.deepEqual(await readRequestJson(req("{}", { "content-length": "11" }), { maxChars: 10, checkContentLength: true }), { ok: false, reason: "too_large" });
  assert.deepEqual(await readRequestJson(req("{}", { "content-length": "abc" }), { maxChars: 10, checkContentLength: true }), { ok: true, value: {} });
  assert.deepEqual(await readRequestJson(req(""), { maxChars: 10 }), { ok: false, reason: "invalid_json" });
  assert.deepEqual(await readRequestJson(req("{oops"), { maxChars: 10 }), { ok: false, reason: "invalid_json" });
});

test("with a cap a failure to read the text is thrown, unless readErrorAsEmpty makes it an empty body", async () => {
  const broken = () => ({ json: async () => ({}), text: async () => { throw new TypeError("Body is unusable"); }, headers: new Headers() });
  await assert.rejects(() => readRequestJson(broken(), { maxChars: 10 }), TypeError);
  assert.deepEqual(await readRequestJson(broken(), { maxChars: 10, readErrorAsEmpty: true }), { ok: false, reason: "invalid_json" });
});
