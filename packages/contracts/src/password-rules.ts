import { COMMON_PASSWORDS } from './common-passwords';

/**
 * Sprint 17 (D-144, decision 6): the part of the one password rule that looks at WHAT the password is (the length is in account.ts). Used by every request that sets
 * a password and by the forms, which say it before anything is sent. No imports besides the list, so a page can use it without the rest of the contracts.
 * Existing accounts are never checked: only a password that is being set.
 */
export type PasswordWeakness = 'common' | 'email';

const COMMON: ReadonlySet<string> = new Set(COMMON_PASSWORDS);
const plain = (value: string): string => value.trim().toLowerCase();

/** Why this password is too easy to guess, or null: on the list, or the account's own email address (or the part of it before the @). Capitals and outer spaces do not matter. */
export function passwordWeakness(password: string, email?: string | null): PasswordWeakness | null {
  const typed = plain(password);
  if (COMMON.has(typed)) return 'common';
  const address = plain(email ?? '');
  if (address !== '' && (typed === address || typed === address.split('@')[0])) return 'email';
  return null;
}

/** The sentence a form shows. */
export const PASSWORD_WEAKNESS_TEXT: Readonly<Record<PasswordWeakness, string>> = {
  common: 'This password is too common. Choose one that is harder to guess.',
  email: 'Do not use your email address as the password. Choose another one.',
};

/** The same, as an API issue: it starts with the field, like "password must be at least 8 characters". */
export const PASSWORD_WEAKNESS_ISSUE: Readonly<Record<PasswordWeakness, string>> = {
  common: 'password is too common, choose one that is harder to guess',
  email: 'password must not be your email address',
};

export function passwordWeaknessText(password: string, email?: string | null): string | null {
  const weakness = passwordWeakness(password, email);
  return weakness === null ? null : PASSWORD_WEAKNESS_TEXT[weakness];
}
