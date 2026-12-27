import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FormAlert } from "../../components/auth/AccountCard";
import { PasswordFieldWithError } from "../../components/auth/PasswordFieldWithError";
import { newPasswordProblem } from "../../lib/new-password";
import { signupFormProblem } from "../../lib/signup-form";

// Run by test/new-password.test.ts in a process of its own. Prints the drawn forms as JSON.

// The test runner compiles JSX to React.createElement (the app itself uses the automatic runtime).
(globalThis as { React?: typeof React }).React = React;

const reset = (password: string): string =>
  renderToStaticMarkup(React.createElement(PasswordFieldWithError, { id: "password", label: "New password", autoComplete: "new-password", value: password, onChange: () => {}, error: newPasswordProblem(password) ?? undefined }));

process.stdout.write(
  JSON.stringify({
    reset: reset("password"),
    resetGood: reset("mango-Tree-42-lamp"),
    signup: renderToStaticMarkup(React.createElement(FormAlert, { tone: "error", id: "signup-error", children: signupFormProblem({ name: "Ayesha", email: "ayesha@example.test", password: "password" }) })),
  }),
);
