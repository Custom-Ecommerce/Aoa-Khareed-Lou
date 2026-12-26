import { test } from "node:test";
import assert from "node:assert/strict";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FlowPasswordFields } from "../components/auth/password-flow-form";
import { newPasswordProblem } from "../lib/admin-users";
import { flowProblems } from "../lib/password-flow";

// Sprint 17 (D-144, decision 6): the console's reset and invitation pages say it when a password is a common one.

// The test runner compiles JSX to React.createElement (the app itself uses the automatic runtime).
(globalThis as { React?: typeof React }).React = React;

const COMMON = "This password is too common. Choose one that is harder to guess.";
const TOKEN = "A".repeat(43);

test("reset and invitation refuse a common password before anything is sent; a strong one passes; the length keeps its words", () => {
  for (const flow of ["reset", "invite"] as const) {
    for (const password of ["password", "PassWord", " 12345678 ", "Lahore123"]) assert.equal(flowProblems(flow, { email: "", password, confirm: password }, TOKEN).password, COMMON, password);
    assert.deepEqual(flowProblems(flow, { email: "", password: "mango-Tree-42-lamp", confirm: "mango-Tree-42-lamp" }, TOKEN), {});
    assert.equal(flowProblems(flow, { email: "", password: "short", confirm: "short" }, TOKEN).password, "The password must be at least 8 characters.");
  }
  assert.equal(newPasswordProblem("Password", "Password"), COMMON);
});

test("the form draws the message as an alert under the password field, and nothing when there is no problem", () => {
  const draw = (password: string) => {
    const form = { email: "", password, confirm: password };
    return renderToStaticMarkup(React.createElement(FlowPasswordFields, { form, problems: flowProblems("reset", form, TOKEN), onChange: () => {} }));
  };
  assert.match(draw("password"), /id="flow-password"[^>]*aria-invalid="true"[\s\S]*<p role="alert"[^>]*>This password is too common\. Choose one that is harder to guess\.<\/p>/);
  assert.doesNotMatch(draw("mango-Tree-42-lamp"), /role="alert"/);
});
