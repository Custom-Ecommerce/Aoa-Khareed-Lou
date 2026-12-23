import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@markaz/contracts";
import { SIGNUP_MESSAGES, SIGNUP_PASSWORD_MAX, SIGNUP_PASSWORD_MIN, signupErrorFrom, signupFormProblem } from "../lib/signup-form";

// BUG-S16-002 (Sprint 16 T3, test 3.1): a sign-up with a missing name, a bad email or a short password only said "Invalid request". The page now names the problem
// before it sends anything, and a refusal from the server (422 with issues) is read the same way.

const good = { name: "Ayesha", email: "ayesha@example.test", password: "x".repeat(PASSWORD_MIN_LENGTH) };

test("BUG-S16-002: each missing or wrong field gets its own clear message, in the order of the form", () => {
  assert.deepEqual([SIGNUP_PASSWORD_MIN, SIGNUP_PASSWORD_MAX], [PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH], "the page uses the one password rule");
  assert.equal(signupFormProblem(good), null);
  assert.equal(signupFormProblem({ name: "", email: "", password: "" }), SIGNUP_MESSAGES.name);
  assert.equal(signupFormProblem({ ...good, name: "   " }), SIGNUP_MESSAGES.name);
  for (const email of ["", "ayesha", "ayesha@bad", "a b@example.test", "@example.test"]) assert.equal(signupFormProblem({ ...good, email }), SIGNUP_MESSAGES.email, email);
  assert.equal(signupFormProblem({ ...good, password: "x".repeat(PASSWORD_MIN_LENGTH - 1) }), SIGNUP_MESSAGES.passwordShort);
  assert.equal(signupFormProblem({ ...good, password: "x".repeat(PASSWORD_MAX_LENGTH + 1) }), SIGNUP_MESSAGES.passwordLong);
  assert.equal(signupFormProblem({ ...good, password: "x".repeat(PASSWORD_MAX_LENGTH) }), null);
  assert.equal(signupFormProblem({ ...good, name: "x".repeat(121) }), SIGNUP_MESSAGES.nameLong);
  for (const message of Object.values(SIGNUP_MESSAGES)) assert.notEqual(message, "Invalid request");
});

test("BUG-S16-002: a 422 with issues from the server is shown as the field's message, never as the bare 'Invalid request'", () => {
  assert.equal(signupErrorFrom({ error: "Invalid request", issues: [{ path: "password", message: "password must be at least 8 characters" }] }), SIGNUP_MESSAGES.passwordShort);
  assert.equal(signupErrorFrom({ error: "Invalid request", issues: [{ path: "password", message: "password must be at most 128 characters" }] }), SIGNUP_MESSAGES.passwordLong);
  assert.equal(signupErrorFrom({ error: "Invalid request", issues: [{ path: "email", message: "Invalid email address" }] }), SIGNUP_MESSAGES.email);
  assert.equal(signupErrorFrom({ error: "Invalid request", issues: [{ path: "name", message: "Too small" }] }), SIGNUP_MESSAGES.name);
  assert.equal(signupErrorFrom({ error: "Invalid request", issues: [{ path: "other", message: "?" }] }), SIGNUP_MESSAGES.fallback);
  assert.equal(signupErrorFrom({ error: "Invalid request" }), SIGNUP_MESSAGES.fallback);
  assert.equal(signupErrorFrom({ error: "An account with this email already exists" }), "An account with this email already exists");
  assert.equal(signupErrorFrom(null), "Signup failed.");
});

test("BUG-S16-002: the page checks before it sends, and the portal route passes the server's issues on", () => {
  const page = readFileSync(join(process.cwd(), "app", "signup", "page.tsx"), "utf8");
  assert.match(page, /signupFormProblem\(\{ name, email, password \}\)/);
  assert.match(page, /signupErrorFrom\(data\)/);
  const route = readFileSync(join(process.cwd(), "app", "api", "auth", "signup", "route.ts"), "utf8");
  assert.match(route, /issues: data\.issues/);
});
