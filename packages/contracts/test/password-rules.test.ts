import { test } from 'node:test';
import assert from 'node:assert/strict';
import { passwordChangeRequestSchema, passwordProblem, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, resetPasswordRequestSchema, signupRequestSchema } from '../src';
import { acceptInviteRequestSchema } from '../src/admin-users';
import { COMMON_PASSWORDS } from '../src/common-passwords';
import { PASSWORD_WEAKNESS_TEXT, passwordWeakness, passwordWeaknessText } from '../src/password-rules';
import { failingPaths } from './helpers';

// Sprint 17 (D-144, decision 6): the most common passwords are refused, and so is the account's own email address, wherever a password is set.

const STRONG = 'mango-Tree-42-lamp';

test('the list: about 200 entries, each lower case, without spaces around it, long enough to pass the length rule, and none twice', () => {
  assert.ok(COMMON_PASSWORDS.length >= 180 && COMMON_PASSWORDS.length <= 260, String(COMMON_PASSWORDS.length));
  assert.equal(new Set(COMMON_PASSWORDS).size, COMMON_PASSWORDS.length);
  for (const entry of COMMON_PASSWORDS) {
    assert.equal(entry, entry.trim().toLowerCase(), entry);
    assert.ok(entry.length >= PASSWORD_MIN_LENGTH && entry.length <= PASSWORD_MAX_LENGTH, entry + ' can never be typed: the length rule refuses it first');
  }
  for (const named of ['password', '12345678', 'qwerty123', 'iloveyou', '11111111', 'passw0rd', 'abc12345', 'pakistan123', 'karachi123', 'lahore123', 'allah123', 'muhammad123']) {
    assert.ok(COMMON_PASSWORDS.includes(named), named);
  }
});

test('a listed password is weak in any spelling of capitals and with spaces around it; one that only contains a listed word is not', () => {
  for (const typed of ['password', 'PASSWORD', 'PassWord', ' password ', 'Pakistan123', '\t12345678\n']) assert.equal(passwordWeakness(typed), 'common', JSON.stringify(typed));
  for (const fine of [STRONG, 'password-of-the-blue-door', 'my pakistan123 kite']) assert.equal(passwordWeakness(fine), null, fine);
});

test('the account email and the part before the @ are weak; another address is not; without an email only the list counts', () => {
  const email = 'Ayesha.Khan@Example.test';
  for (const typed of ['ayesha.khan@example.test', 'AYESHA.KHAN@EXAMPLE.TEST', ' ayesha.khan@example.test ', 'Ayesha.Khan']) assert.equal(passwordWeakness(typed, email), 'email', typed);
  for (const fine of ['ayesha.khan@other.test', 'ayesha.khan99', STRONG]) assert.equal(passwordWeakness(fine, email), null, fine);
  for (const none of [undefined, null, '', '   ']) assert.equal(passwordWeakness('ayesha.khan', none), null);
  assert.equal(passwordWeakness('password', email), 'common');
});

test('the plain check and the sentences for a form: the length comes first, then the list, then the email', () => {
  assert.equal(passwordProblem('short'), 'password must be at least 8 characters');
  assert.match(passwordProblem('Password') ?? '', /^password is too common/);
  assert.match(passwordProblem('ayesha.khan', 'ayesha.khan@example.test') ?? '', /^password must not be your email address/);
  assert.equal(passwordProblem('ayesha.khan'), null);
  assert.equal(passwordProblem(STRONG, 'ayesha.khan@example.test'), null);
  assert.equal(passwordWeaknessText('Password'), PASSWORD_WEAKNESS_TEXT.common);
  assert.equal(passwordWeaknessText('ayesha.khan', 'ayesha.khan@example.test'), PASSWORD_WEAKNESS_TEXT.email);
  assert.equal(passwordWeaknessText(STRONG, 'ayesha.khan@example.test'), null);
});

test('every request that sets a password refuses a listed one on the right field, and takes a strong one', () => {
  const requests = [
    { schema: signupRequestSchema, field: 'password', body: (password: string) => ({ name: 'Ali', email: 'ali@example.test', password }) },
    { schema: resetPasswordRequestSchema, field: 'password', body: (password: string) => ({ token: 't'.repeat(43), password }) },
    { schema: passwordChangeRequestSchema, field: 'newPassword', body: (newPassword: string) => ({ currentPassword: 'password', newPassword }) },
    { schema: acceptInviteRequestSchema, field: 'password', body: (password: string) => ({ token: 't'.repeat(43), password }) },
  ];
  for (const { schema, field, body } of requests) {
    for (const weak of ['password', 'QWERTY123', ' iloveyou ']) assert.deepEqual(failingPaths(schema.safeParse(body(weak)) as never), [field], field + ' ' + weak);
    assert.equal(schema.safeParse(body(STRONG)).success, true);
  }
});

test('sign-up refuses the email address it is sent with, in any spelling; the current password of a change is never judged', () => {
  const signup = (email: string, password: string) => signupRequestSchema.safeParse({ name: 'Ali', email, password });
  assert.deepEqual(failingPaths(signup('Ali.Raza@example.test', 'ali.raza@example.test')), ['password']);
  assert.deepEqual(failingPaths(signup('ali.raza@example.test', 'ALI.RAZA')), ['password']);
  assert.equal(signup('ali.raza@example.test', STRONG).success, true);
  assert.equal(passwordChangeRequestSchema.safeParse({ currentPassword: '12345678', newPassword: STRONG }).success, true, 'an old account can still leave its weak password');
});
