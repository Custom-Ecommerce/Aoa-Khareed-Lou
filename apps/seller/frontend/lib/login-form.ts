/** BUG-S16-009: what the login page says about input that cannot be an account at all. It says nothing about whether an account exists. */
export const LOGIN_INPUT_MESSAGE = "Enter a valid email address, like name@example.com.";

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The first problem of the form, or null when it can be sent. */
export function loginFormProblem(values: { email: string; password: string }): string | null {
  if (!EMAIL_SHAPE.test(values.email.trim())) return LOGIN_INPUT_MESSAGE;
  return values.password === "" ? "Enter your password." : null;
}
