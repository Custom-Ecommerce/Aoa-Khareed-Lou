// Team: accepting, and resend, role, disable, enable, remove. Split from test/team.test.ts (S13-B3); the shared stubs, hooks and helpers are in ./support/team-world.ts.
import { MANAGER, STAFF, INVITEE, STORE_A, STORE_B, type Row, stores, users, members, audits, outbox, setSeatLimit, tokens, acceptPOST, workspaceGET, meGET, settle, call, json, team, member, accept, info, patch, seedMember, inviteAndToken } from './support/team-world';
import { test } from 'node:test';
import assert from 'node:assert/strict';

// ============================================================================================================ accepting

test('accepting: a signed-in user with the invited email becomes an ACTIVE member; the token is cleared, the owner is told, the audit names the member', async () => {
  const { id, raw } = await inviteAndToken('new@zara.pk', 'manager');
  const res = await accept(raw);
  assert.equal(res.status, 200);
  const body = await json(res);
  assert.deepEqual(body, { storeId: STORE_A, storeName: 'Zara Lawn', role: 'manager' });
  const row = members.find((m) => String(m._id) === id)!;
  assert.equal(row.status, 'active');
  assert.equal(String(row.user), INVITEE);
  assert.ok(row.acceptedAt instanceof Date);
  assert.equal(row.tokenHash, undefined, 'the hash is gone: the link works once');
  assert.equal(row.revision, 1);
  await settle();
  const told = outbox.find((r) => r.template === 'staff_invite_accepted')!;
  assert.equal(told.to, 'owner@zara.pk');
  assert.ok(told.bodyText.includes('new@zara.pk'));
  assert.ok(told.bodyText.includes('Manager'));
  assert.equal(audits.at(-1)!.action, 'team.accept');
  assert.equal(audits.at(-1)!.actorId, 'seller:' + INVITEE);
  assert.equal(audits.at(-1)!.details.role, 'manager');
  assert.equal(JSON.stringify(audits).includes(raw), false);
});

test('a reused token, an expired token, an unknown token, a malformed token and a wrong account all get the SAME neutral 400 INVITE_INVALID', async () => {
  const { id, raw } = await inviteAndToken('new@zara.pk');
  assert.equal((await accept(raw)).status, 200);
  const answers: unknown[] = [];
  answers.push(await accept(raw)); // reused
  const expired = await inviteAndToken('late@zara.pk');
  members.find((m) => String(m._id) === expired.id)!.expiresAt = new Date(Date.now() - 1000);
  users[STAFF]!.email = 'late@zara.pk';
  answers.push(await accept(expired.raw, 'staff')); // expired (right account)
  answers.push(await accept('A'.repeat(43))); // unknown, well formed
  answers.push(await accept('x'.repeat(25))); // malformed (long enough for the body schema, not a token)
  const other = await inviteAndToken('other@zara.pk');
  answers.push(await accept(other.raw, 'support')); // wrong account (another address)
  const texts = new Set<string>();
  for (const res of answers as Response[]) {
    assert.equal(res.status, 400);
    const body = await json(res);
    assert.equal(body.code, 'INVITE_INVALID');
    texts.add(JSON.stringify(body.errors));
  }
  assert.equal(texts.size, 1, 'one message for every refusal: a guess learns nothing');
  void id;
});

test('a wrong account does NOT use the token up: the right account can still accept afterwards', async () => {
  const { id, raw } = await inviteAndToken('new@zara.pk', 'support');
  assert.equal((await accept(raw, 'staff')).status, 400, 'the staff account is not the invited address');
  assert.equal((await accept(raw, 'stranger')).status, 400);
  const row = members.find((m) => String(m._id) === id)!;
  assert.equal(row.status, 'invited');
  assert.match(row.tokenHash, /^[0-9a-f]{64}$/);
  assert.equal((await accept(raw, 'invitee')).status, 200);
});

test('the email match ignores case: an account with another spelling of the invited address accepts', async () => {
  users[INVITEE]!.email = 'NEW@Zara.PK';
  const { raw } = await inviteAndToken('new@zara.pk');
  assert.equal((await accept(raw)).status, 200);
});

test('two accepts at once: one wins, the other is the neutral 400 (a compare-and-set on the token)', async () => {
  const { raw } = await inviteAndToken('new@zara.pk');
  const results = await Promise.all([accept(raw), accept(raw)]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 400]);
  assert.equal(members.filter((m) => m.status === 'active').length, 1);
});

test('accepting needs a session: no login is 401 and an admin session is 403; a body with another key is 400', async () => {
  const { raw } = await inviteAndToken('new@zara.pk');
  assert.equal((await accept(raw, null)).status, 401);
  assert.equal((await accept(raw, 'admin')).status, 403);
  assert.equal((await call(acceptPOST, 'POST', '/api/team/accept', { token: tokens.invitee, body: { token: raw, store: STORE_B } })).status, 400);
  assert.equal((await call(acceptPOST, 'POST', '/api/team/accept', { token: tokens.invitee, body: {} })).status, 400);
  assert.equal(members[0]!.status, 'invited');
});

test('a person already a member of the store through another row cannot accept a second invite there: the neutral 400', async () => {
  seedMember(INVITEE, 'staff', 'active', { email: 'old@zara.pk' });
  const { raw } = await inviteAndToken('new@zara.pk');
  const res = await accept(raw);
  assert.equal(res.status, 400);
  assert.equal((await json(res)).code, 'INVITE_INVALID');
});

test('one user may be a member of several stores, with a role in each; the workspace and users/me list them (owned first), with the role', async () => {
  const a = await inviteAndToken('new@zara.pk', 'manager');
  const b = await inviteAndToken('new@zara.pk', 'support', { token: tokens.ownerB, store: STORE_B });
  assert.equal((await accept(a.raw)).status, 200);
  assert.equal((await accept(b.raw)).status, 200);
  const workspace = await json(await call(workspaceGET, 'GET', '/api/workspace', { token: tokens.invitee }));
  assert.deepEqual(workspace.stores.map((s: Row) => [s.id, s.role]), [[STORE_A, 'manager'], [STORE_B, 'support']]);
  assert.equal(workspace.limits.used, 0, 'a store you only work in is not one you own');
  const me = await json(await call(meGET, 'GET', '/api/users/me', { token: tokens.invitee }));
  assert.deepEqual(me.user.stores, [], 'stores stays the OWNED ids, as every caller has always read it');
  assert.deepEqual(me.user.storeAccess, [{ id: STORE_A, role: 'manager' }, { id: STORE_B, role: 'support' }]);
});

test('the workspace and users/me of an owner carry role owner; an invited, disabled or removed member sees no store', async () => {
  const owner = await json(await call(workspaceGET, 'GET', '/api/workspace', { token: tokens.owner }));
  assert.deepEqual(owner.stores.map((s: Row) => [s.id, s.role]), [[STORE_A, 'owner']]);
  assert.equal(owner.limits.used, 1);
  const me = await json(await call(meGET, 'GET', '/api/users/me', { token: tokens.owner }));
  assert.deepEqual(me.user.storeAccess, [{ id: STORE_A, role: 'owner' }]);
  assert.deepEqual(me.user.stores, [STORE_A]);
  for (const status of ['invited', 'disabled']) {
    members.length = 0;
    seedMember(MANAGER, 'manager', status, status === 'invited' ? { user: undefined } : {});
    const w = await json(await call(workspaceGET, 'GET', '/api/workspace', { token: tokens.manager }));
    assert.deepEqual(w.stores, [], status);
    const m = await json(await call(meGET, 'GET', '/api/users/me', { token: tokens.manager }));
    assert.deepEqual(m.user.storeAccess, [], status);
  }
  members.length = 0;
  assert.deepEqual((await json(await call(workspaceGET, 'GET', '/api/workspace', { token: tokens.manager }))).stores, [], 'removed: no row at all');
});

test('the invite info route shows the store, role and email to a holder of a valid token with no session; every other token is { valid: false }', async () => {
  const { id, raw } = await inviteAndToken('new@zara.pk', 'staff');
  const ok = await info(raw);
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await json(ok), { valid: true, storeName: 'Zara Lawn', role: 'staff', email: 'new@zara.pk' });
  for (const bad of ['A'.repeat(43), 'short', '', 'x'.repeat(500)]) assert.deepEqual(await json(await info(bad)), { valid: false }, bad);
  assert.deepEqual(await json(await info(null)), { valid: false });
  members.find((m) => String(m._id) === id)!.expiresAt = new Date(Date.now() - 1000);
  assert.deepEqual(await json(await info(raw)), { valid: false }, 'expired');
  members.find((m) => String(m._id) === id)!.expiresAt = new Date(Date.now() + 100000);
  assert.equal((await accept(raw)).status, 200);
  assert.deepEqual(await json(await info(raw)), { valid: false }, 'used');
});

// ============================================================================================================ resend, role, disable, enable, remove

test('resend: a new link, the OLD link is dead at once, the revision moves, a new email is queued; a stale revision is 409; only an open invitation can be resent', async () => {
  const first = await inviteAndToken('new@zara.pk', 'manager');
  const res = await member('resend', first.id, { revision: first.revision });
  assert.equal(res.status, 200);
  await settle();
  assert.equal((await json(res)).member.revision, 1);
  const mails = outbox.filter((r) => r.template === 'staff_invite');
  assert.equal(mails.length, 2);
  const second = /token=([A-Za-z0-9_-]{43})/.exec(mails[1]!.bodyText)![1]!;
  assert.notEqual(second, first.raw);
  assert.equal((await accept(first.raw)).status, 400, 'the old link no longer works');
  assert.equal((await info(first.raw).then(json)).valid, false);
  assert.equal(audits.at(-1)!.action, 'team.resend');
  assert.equal((await member('resend', first.id, { revision: 0 })).status, 409, 'revision 0 was read before the resend');
  assert.equal((await accept(second)).status, 200, 'the new link works');
  assert.equal((await member('resend', first.id, { revision: 2 })).status, 409, 'an accepted invitation cannot be resent');
});

test('resend revives an expired invitation with a new 7 day link', async () => {
  const first = await inviteAndToken('new@zara.pk');
  members[0]!.expiresAt = new Date(Date.now() - 1000);
  const listed = (await json(await team())).members[0];
  assert.equal(listed.inviteExpired, true, 'the list says the link stopped working');
  assert.equal((await member('resend', first.id, { revision: 0 })).status, 200);
  assert.ok(members[0]!.expiresAt.getTime() > Date.now() + 6.9 * 86_400_000);
  assert.equal((await json(await team())).members[0].inviteExpired, false);
});

test('role change: one compare-and-set on the revision; a stale revision is 409 and changes nothing; the role must be a staff role', async () => {
  const row = seedMember(MANAGER, 'manager');
  const ok = await member('role', String(row._id), { role: 'support', revision: 0 });
  assert.equal(ok.status, 200);
  const body = await json(ok);
  assert.equal(body.member.role, 'support');
  assert.equal(body.member.revision, 1);
  assert.equal(row.role, 'support');
  assert.deepEqual([audits.at(-1)!.action, audits.at(-1)!.details.from, audits.at(-1)!.details.to, audits.at(-1)!.details.actorRole], ['team.role', 'manager', 'support', 'owner']);
  const stale = await member('role', String(row._id), { role: 'staff', revision: 0 });
  assert.equal(stale.status, 409);
  assert.equal((await json(stale)).code, 'MEMBER_CHANGED');
  assert.equal(row.role, 'support');
  for (const role of ['owner', 'admin', 'x']) assert.equal((await member('role', String(row._id), { role, revision: 1 })).status, 400, role);
  assert.equal((await member('role', String(row._id), { role: 'staff' })).status, 400, 'the revision is required');
});

test('disable: the member is refused on the VERY NEXT request (status read from the database every time); enable gives access back', async () => {
  const row = seedMember(MANAGER, 'manager');
  assert.equal((await patch({ tax: { enabled: true, ratePercent: 17 } }, 'manager')).status, 200, 'an active manager changes the tax');
  const off = await member('disable', String(row._id), { revision: 0 });
  assert.equal(off.status, 200);
  assert.equal((await json(off)).member.status, 'disabled');
  const refused = await patch({ tax: { enabled: false } }, 'manager');
  assert.equal(refused.status, 403, 'the next request after the disable');
  assert.equal(stores[STORE_A]!.storefront.tax.enabled, true, 'nothing was written');
  assert.equal(audits.find((a) => a.action === 'team.disable')!.details.actorRole, 'owner');
  assert.equal((await member('disable', String(row._id), { revision: 1 })).status, 409, 'only an active member can be disabled');
  assert.equal((await member('enable', String(row._id), { revision: 1 })).status, 200);
  assert.equal((await patch({ tax: { enabled: false } }, 'manager')).status, 200, 'and back');
});

test('disable and enable refuse an invitation (409 MEMBER_STATE); an invitation is removed, not disabled', async () => {
  const first = await inviteAndToken('new@zara.pk');
  const res = await member('disable', first.id, { revision: 0 });
  assert.equal(res.status, 409);
  assert.equal((await json(res)).code, 'MEMBER_STATE');
  assert.equal((await member('enable', first.id, { revision: 0 })).status, 409);
});

test('remove: the row is deleted, the person is refused at once and told by email; removing an open invitation sends no "access removed" email and kills its link', async () => {
  const row = seedMember(MANAGER, 'manager');
  assert.equal((await patch({ tax: { enabled: true, ratePercent: 5 } }, 'manager')).status, 200);
  const res = await member('remove', String(row._id), { revision: 0 });
  assert.equal(res.status, 200);
  assert.deepEqual(await json(res), { removed: true });
  await settle();
  assert.equal(members.length, 0);
  assert.equal((await patch({ tax: { enabled: false } }, 'manager')).status, 403);
  const told = outbox.find((r) => r.template === 'staff_access_removed')!;
  assert.equal(told.to, 'manager@zara.pk');
  assert.ok(told.bodyText.includes('Zara Lawn'));
  assert.equal(audits.at(-1)!.action, 'team.remove');

  outbox.length = 0;
  const pending = await inviteAndToken('new@zara.pk');
  assert.equal((await member('remove', pending.id, { revision: 0 })).status, 200);
  await settle();
  assert.equal(outbox.some((r) => r.template === 'staff_access_removed'), false);
  assert.equal((await accept(pending.raw)).status, 400, 'the removed invitation link is dead');
  assert.equal((await member('remove', pending.id, { revision: 0 })).status, 404, 'already gone');
});

test('a stale revision on remove is 409 and the row stays', async () => {
  const row = seedMember(MANAGER, 'manager');
  row.revision = 3;
  const res = await member('remove', String(row._id), { revision: 2 });
  assert.equal(res.status, 409);
  assert.equal(members.length, 1);
});

test('the list: members with role and status, the seats against the plan, names of those who accepted, never a token hash', async () => {
  seedMember(MANAGER, 'manager');
  await inviteAndToken('new@zara.pk', 'support');
  const res = await team();
  assert.equal(res.status, 200);
  const body = await json(res);
  assert.equal(body.members.length, 2);
  assert.deepEqual(body.seats, { used: 2, limit: 3 });
  const active = body.members.find((m: Row) => m.status === 'active');
  assert.equal(active.name, 'Mona');
  assert.equal(active.email, 'manager@zara.pk');
  assert.equal(JSON.stringify(body).includes('tokenHash'), false);
  assert.equal(JSON.stringify(body).includes(members[1]!.tokenHash), false);
  setSeatLimit(null);
  assert.equal((await json(await team())).seats.limit, null);
});
