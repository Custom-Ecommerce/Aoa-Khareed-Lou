import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { hashPassword, verifyPassword } from '../src/password';

/*
 * BUG-S16-074: bcryptjs 2.4.3 never ends on a broken half of an emoji (a lone surrogate). It fills the memory until the whole server stops, and one sign-in
 * request without an account was enough. The calls run in a child process with little memory and a time limit, so a return of the bug cannot hang the test run.
 */
test('BUG-S16-074: a password with a broken half of an emoji is answered at once, in sign-in and in sign-up', () => {
  const script = `
    import { hashPassword, verifyPassword } from './src/password.ts';
    const hash = await hashPassword('correct-horse');
    for (const odd of ['x\\uD800y', 'correct-horse\\uD800', '\\uDC00correct', '\\uD800\\uD800aaaa']) {
      if (await verifyPassword(odd, hash)) process.exit(2);
      await hashPassword(odd);
    }
    process.exit(0);`;
  const child = spawnSync(process.execPath, ['--max-old-space-size=128', '--import', 'tsx', '--input-type=module', '-e', script], { cwd: path.resolve(__dirname, '..'), timeout: 20_000, encoding: 'utf8' });
  assert.equal(child.error, undefined, 'it did not finish in time');
  assert.equal(child.status, 0, child.stderr.slice(0, 400));
});

test('BUG-S16-074: whole emoji and Urdu letters in a password still count, letter by letter', async () => {
  const hash = await hashPassword('پاس-ورڈ-\u{1F600}');
  assert.equal(await verifyPassword('پاس-ورڈ-\u{1F600}', hash), true);
  assert.equal(await verifyPassword('پاس-ورڈ-\u{1F601}', hash), false);
});
