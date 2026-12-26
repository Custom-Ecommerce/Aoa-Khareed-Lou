/**
 * Sprint 16 (BUG-S16-002): the sign-up form's messages. The page checks the three fields before it sends anything and says what is wrong in plain words; a refusal
 * from the server (422 with `issues`, apps/seller/backend/src/lib/placeholder.ts) is read the same way, so the visitor never sees a bare "Invalid request".
 * The limits are the one password rule of @markaz/contracts (account.ts); test/signup-form.test.ts keeps them equal.
 */

import { PASSWORD_WEAKNESS_TEXT, passwordWeaknessText } from "@markaz/contracts/password-rules";

export const SIGNUP_PASSWORD_MIN = 8;
export const SIGNUP_PASSWORD_MAX = 128;
const SIGNUP_NAME_MAX = 120;

export const SIGNUP_MESSAGES = {
  name: "Enter your name.",
  nameLong: "Use a name of at most 120 characters.",
  email: "Enter a valid email address, like name@example.com.",
  passwordShort: "Use a password of at least 8 characters.",
  passwordLong: "Use a password of at most 128 characters.",
  fallback: "Check your name, email and password, then try again.",
} as const;

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The first problem of the form, in the order of the fields, or null when it can be sent. */
export function signupFormProblem(values: { name: string; email: string; password: string }): string | null {
  const name = values.name.trim();
  if (name === "") return SIGNUP_MESSAGES.name;
  if (name.length > SIGNUP_NAME_MAX) return SIGNUP_MESSAGES.nameLong;
  if (!EMAIL_SHAPE.test(values.email.trim())) return SIGNUP_MESSAGES.email;
  if (values.password.length < SIGNUP_PASSWORD_MIN) return SIGNUP_MESSAGES.passwordShort;
  if (values.password.length > SIGNUP_PASSWORD_MAX) return SIGNUP_MESSAGES.passwordLong;
  // Sprint 17 (decision 6): a common password, or the address typed above.
  return passwordWeaknessText(values.password, values.email);
}

/** The message for a refused sign-up: the first field the server named, else the server's own words (a taken email, a limit), else a generic line. */
export function signupErrorFrom(data: unknown): string {
  const body = (typeof data === "object" && data !== null ? data : {}) as { error?: unknown; message?: unknown; issues?: unknown };
  if (Array.isArray(body.issues)) {
    const first = body.issues[0] as { path?: unknown; message?: unknown } | undefined;
    const path = typeof first?.path === "string" ? first.path : "";
    const said = typeof first?.message === "string" ? first.message : "";
    if (path === "name") return /most|big/i.test(said) ? SIGNUP_MESSAGES.nameLong : SIGNUP_MESSAGES.name;
    if (path === "email") return SIGNUP_MESSAGES.email;
    if (path === "password" && /too common/i.test(said)) return PASSWORD_WEAKNESS_TEXT.common;
    if (path === "password" && /email address/i.test(said)) return PASSWORD_WEAKNESS_TEXT.email;
    if (path === "password") return /most|big/i.test(said) ? SIGNUP_MESSAGES.passwordLong : SIGNUP_MESSAGES.passwordShort;
    return SIGNUP_MESSAGES.fallback;
  }
  if (body.error === "Invalid request") return SIGNUP_MESSAGES.fallback;
  if (typeof body.error === "string" && body.error !== "") return body.error;
  if (typeof body.message === "string" && body.message !== "") return body.message;
  return "Signup failed.";
}
