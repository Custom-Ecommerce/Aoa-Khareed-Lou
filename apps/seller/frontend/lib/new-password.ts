import { passwordWeaknessText } from "@markaz/contracts/password-rules";

/**
 * Sprint 17 (D-144, decision 6): what the reset page and the account page check before they send a new password. The same rule as the server (@markaz/contracts
 * account.ts: 8 to 128 characters, not a common password, not the account's own email address); test/new-password.test.ts keeps the limits equal.
 */
export const NEW_PASSWORD_MIN = 8;
export const NEW_PASSWORD_MAX = 128;

export function newPasswordProblem(password: string, email?: string | null): string | null {
  if (password.length < NEW_PASSWORD_MIN) return `Use at least ${NEW_PASSWORD_MIN} characters.`;
  if (password.length > NEW_PASSWORD_MAX) return `Use at most ${NEW_PASSWORD_MAX} characters.`;
  return passwordWeaknessText(password, email);
}
