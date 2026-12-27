import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { POST } from "../app/api/auth/login/route";
import { LOGIN_INPUT_MESSAGE, loginFormProblem } from "../lib/login-form";

const read = (file: string): string => readFileSync(join(process.cwd(), ...file.split("/")), "utf8");
const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

test("BUG-S16-009: the login page says what is wrong with the email instead of 'Invalid request'", async () => {
  assert.equal(loginFormProblem({ email: "not-an-email", password: "x" }), LOGIN_INPUT_MESSAGE);
  assert.equal(loginFormProblem({ email: "", password: "x" }), LOGIN_INPUT_MESSAGE);
  assert.equal(loginFormProblem({ email: "a@b.pk", password: "" }), "Enter your password.");
  assert.equal(loginFormProblem({ email: "a@b.pk", password: "x" }), null);
  assert.match(read("app/login/page.tsx"), /loginFormProblem\(\{ email, password \}\)/);

  globalThis.fetch = (async () => new Response(JSON.stringify({ error: "Invalid request", issues: [{ path: "email", message: "Invalid email" }] }), { status: 422 })) as typeof fetch;
  const res = await POST(new NextRequest("http://seller.test/api/auth/login", { method: "POST", body: JSON.stringify({ email: "a@b@c.pk", password: "whatever-123" }) }));
  assert.equal(res.status, 422);
  assert.deepEqual(await res.json(), { error: LOGIN_INPUT_MESSAGE });
});
