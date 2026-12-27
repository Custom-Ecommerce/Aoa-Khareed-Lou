import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@markaz/contracts";
import { newPasswordProblem } from "../lib/new-password";
import { signupErrorFrom, signupFormProblem } from "../lib/signup-form";

// Sprint 17 (D-144, decision 6): the sign-up, reset and account forms say it when a password is a common one or the account's own email address.

const COMMON = "This password is too common. Choose one that is harder to guess.";
const OWN_EMAIL = "Do not use your email address as the password. Choose another one.";
const STRONG = "mango-Tree-42-lamp";
const source = (...parts: string[]) => readFileSync(join(process.cwd(), ...parts), "utf8");

test("sign-up: a common password and the typed email address get their own message; the length rule keeps its words and comes first", () => {
  const good = { name: "Ayesha", email: "Ayesha.Khan@example.test", password: STRONG };
  assert.equal(signupFormProblem(good), null);
  for (const password of ["password", "PASSWORD", " iloveyou ", "Pakistan123"]) assert.equal(signupFormProblem({ ...good, password }), COMMON, password);
  for (const password of ["ayesha.khan@example.test", "AYESHA.KHAN"]) assert.equal(signupFormProblem({ ...good, password }), OWN_EMAIL, password);
  assert.equal(signupFormProblem({ ...good, password: "short" }), "Use a password of at least 8 characters.");
});

test("sign-up: the server's refusal of such a password is shown in the same words", () => {
  const refused = (message: string) => signupErrorFrom({ error: "Invalid request", issues: [{ path: "password", message }] });
  assert.equal(refused("password is too common, choose one that is harder to guess"), COMMON);
  assert.equal(refused("password must not be your email address"), OWN_EMAIL);
});

test("reset and account page: one check with the old length words, then the list, then the email", () => {
  assert.equal(newPasswordProblem("x".repeat(PASSWORD_MIN_LENGTH - 1)), "Use at least 8 characters.");
  assert.equal(newPasswordProblem("x".repeat(PASSWORD_MAX_LENGTH + 1)), "Use at most 128 characters.");
  assert.equal(newPasswordProblem("PassWord"), COMMON);
  assert.equal(newPasswordProblem("ayesha.khan", "Ayesha.Khan@example.test"), OWN_EMAIL);
  assert.equal(newPasswordProblem("ayesha.khan"), null, "the reset page does not know the email: the server says it");
  assert.equal(newPasswordProblem(STRONG, "ayesha.khan@example.test"), null);
});

test("the forms draw the message: under the password field of the reset form and in the sign-up form's alert", () => {
  // These tests run with the react-server condition, where nothing can be drawn, so a second process without it draws the components.
  const html = JSON.parse(execFileSync(process.execPath, ["--import", "tsx", "test/support/draw-password-forms.ts"], { cwd: process.cwd(), encoding: "utf8", env: { ...process.env, NODE_OPTIONS: "" } })) as { reset: string; resetGood: string; signup: string };
  assert.match(html.reset, /<input[^>]*id="password"[^>]*aria-describedby="password-error"|<input[^>]*aria-describedby="password-error"[^>]*id="password"/);
  assert.match(html.reset, /<p id="password-error"[^>]*>This password is too common\. Choose one that is harder to guess\.<\/p>/);
  assert.doesNotMatch(html.resetGood, /password-error|too common/);
  assert.match(html.signup, /<div id="signup-error" role="alert"[^>]*>This password is too common\. Choose one that is harder to guess\.<\/div>/);
});

test("the three pages use these pieces, and the strength bar does not call a common password fair", () => {
  assert.match(source("app", "signup", "page.tsx"), /<FormAlert tone="error" id="signup-error">\s*\{errorMessage\}/);
  assert.match(source("app", "signup", "page.tsx"), /passwordWeakness\(pw\) !== null\) return 0/);
  assert.match(source("app", "reset-password", "page.tsx"), /newPasswordProblem\(password\)/);
  assert.match(source("app", "reset-password", "page.tsx"), /<PasswordFieldWithError id="password"[^>]*error=\{fieldErrors\.password\}/);
  assert.match(source("app", "(dashboard)", "s", "[storeId]", "account", "page.tsx"), /newPasswordProblem\(next, email\)/);
});
