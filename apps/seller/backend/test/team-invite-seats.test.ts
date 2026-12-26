// Team: the invite and the seats. Split from test/team.test.ts (S13-B3); the shared stubs, hooks and helpers are in ./support/team-world.ts.
import { OWNER, MANAGER, STAFF, STORE_A, STORE_B, members, audits, outbox, setSeatLimit, tokens, settle, sha, json, invite, member, seedMember } from './support/team-world';
import { test } from 'node:test';
import assert from 'node:assert/strict';

// ============================================================================================================ the invite

test('the owner invites: an invited member, the email queued with a 7 day link, only the HASH of the token stored, nothing secret in the answer or the audit', async () => {
  const res = await invite({ email: '  Sara@Example.PK ', role: 'support' });
  assert.equal(res.status, 201);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  await settle();
  const body = await json(res);
  assert.equal(body.member.email, 'sara@example.pk', 'stored lower case');
  assert.equal(body.member.role, 'support');
  assert.equal(body.member.status, 'invited');
  assert.equal(body.member.inviteExpired, false);
  assert.equal(body.member.revision, 0);

  const row = members[0]!;
  assert.equal(String(row.store), STORE_A);
  assert.equal(String(row.invitedBy), OWNER);
  assert.equal(row.user, undefined, 'no account yet');
  assert.match(row.tokenHash, /^[0-9a-f]{64}$/);
  const days = (row.expiresAt.getTime() - Date.now()) / 86_400_000;
  assert.ok(days > 6.99 && days <= 7.001, 'the invite lasts 7 days: ' + days);

  const mail = outbox.find((r) => r.template === 'staff_invite')!;
  assert.equal(mail.to, 'sara@example.pk');
  const raw = /https:\/\/seller\.ourplatform\.pk\/accept-invite\?token=([A-Za-z0-9_-]{43})/.exec(mail.bodyText)?.[1];
  assert.ok(raw, 'the link carries the raw token');
  assert.equal(sha(raw!), row.tokenHash, 'the row holds only the hash of the token in the link');
  assert.ok(mail.bodyText.includes('Zara Lawn'));
  assert.ok(mail.bodyText.includes('Support'));
  assert.ok(mail.bodyText.includes('Ayesha Khan'), 'who invited');

  for (const text of [JSON.stringify(body), JSON.stringify(audits)]) {
    assert.equal(text.includes(raw!), false, 'the raw token is never answered or audited');
    assert.equal(text.includes(row.tokenHash), false, 'nor is its hash');
  }
  assert.equal(audits.at(-1)!.action, 'team.invite');
  assert.equal(audits.at(-1)!.actorId, 'seller:' + OWNER);
  assert.equal(audits.at(-1)!.details.actorRole, 'owner');
  assert.equal(audits.at(-1)!.details.invitedRole, 'support');
});

test('a bad invite body is a 400 that names the field and writes nothing: no email, a role that is not a staff role, an unknown key', async () => {
  const attempts: Array<[unknown, string]> = [
    [{ role: 'staff' }, 'email'],
    [{ email: 'not-an-email', role: 'staff' }, 'email'],
    [{ email: 'a@b.pk' }, 'role'],
    [{ email: 'a@b.pk', role: 'owner' }, 'role'],
    [{ email: 'a@b.pk', role: 'admin' }, 'role'],
    [{ email: 'a@b.pk', role: 'Manager' }, 'role'],
    [{ email: 'a@b.pk', role: 'staff', store: STORE_B }, 'store'],
    [{ email: 'a@b.pk', role: 'staff', status: 'active' }, 'status'],
    [{ email: 'a@b.pk', role: 'staff', tokenHash: 'a'.repeat(64) }, 'tokenHash'],
    ['not json', 'body'],
  ];
  for (const [body, field] of attempts) {
    const res = await invite(body);
    assert.equal(res.status, 400, JSON.stringify(body));
    assert.equal((await json(res)).field, field, JSON.stringify(body));
  }
  assert.equal(members.length, 0);
  assert.equal(outbox.length, 0);
});

test("the owner's own email cannot be invited to the same store (any spelling), but is fine for another seller's store", async () => {
  for (const email of ['owner@zara.pk', 'OWNER@Zara.PK', ' owner@zara.pk ']) {
    const res = await invite({ email, role: 'manager' });
    assert.equal(res.status, 409, email);
    const body = await json(res);
    assert.equal(body.code, 'OWNER_EMAIL');
    assert.equal(body.field, 'email');
  }
  assert.equal(members.length, 0);
  // Seller B may invite Seller A: it is only their own store that the owner address is refused for.
  assert.equal((await invite({ email: 'owner@zara.pk', role: 'staff' }, { token: tokens.ownerB, store: STORE_B })).status, 201);
});

test('one invite per email per store: a second invite is 409 INVITE_EXISTS, an active or disabled member is 409 ALREADY_MEMBER, another store is free', async () => {
  assert.equal((await invite({ email: 'sara@example.pk', role: 'staff' })).status, 201);
  const again = await invite({ email: 'SARA@example.pk', role: 'manager' });
  assert.equal(again.status, 409);
  assert.equal((await json(again)).code, 'INVITE_EXISTS');
  assert.equal(members.length, 1);
  seedMember(MANAGER, 'manager');
  const active = await invite({ email: 'manager@zara.pk', role: 'staff' });
  assert.equal(active.status, 409);
  assert.equal((await json(active)).code, 'ALREADY_MEMBER');
  members[1]!.status = 'disabled';
  assert.equal((await json(await invite({ email: 'manager@zara.pk', role: 'staff' }))).code, 'ALREADY_MEMBER');
  assert.equal((await invite({ email: 'sara@example.pk', role: 'staff' }, { token: tokens.ownerB, store: STORE_B })).status, 201, 'the same address in another store is a different invite');
});

test('two invites at once: the unique {store, email} index lets one win, the other is 409 INVITE_EXISTS', async () => {
  const results = await Promise.all([invite({ email: 'race@example.pk', role: 'staff' }), invite({ email: 'race@example.pk', role: 'staff' })]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  assert.equal(members.length, 1);
});

// ============================================================================================================ the seats

test('the plan seats: an invite is refused with 403 PLAN_LIMIT_REACHED at the limit; invited and active members hold a seat, a disabled one does not', async () => {
  setSeatLimit(2);
  assert.equal((await invite({ email: 'one@example.pk', role: 'staff' })).status, 201, 'invited holds a seat');
  seedMember(MANAGER, 'manager');
  const full = await invite({ email: 'three@example.pk', role: 'staff' });
  assert.equal(full.status, 403);
  const body = await json(full);
  assert.equal(body.code, 'PLAN_LIMIT_REACHED');
  assert.equal(body.limitKind, 'staffSeats');
  assert.equal(body.limit, 2);
  assert.equal(body.used, 2);
  assert.equal(body.errors[0].message, 'Your Growth plan allows 2 staff seats and all 2 are in use. Upgrade your plan to invite more.');
  assert.equal(body.planName, 'Growth');
  assert.equal(members.length, 2, 'nothing was written');
  members.find((m) => m.user === MANAGER)!.status = 'disabled';
  assert.equal((await invite({ email: 'three@example.pk', role: 'staff' })).status, 201, 'a disabled member released the seat');
});

test('the Free plan (0 seats) refuses the first invite; an unlimited plan (null) never refuses', async () => {
  setSeatLimit(0);
  const res = await invite({ email: 'one@example.pk', role: 'staff' });
  assert.equal(res.status, 403);
  assert.equal((await json(res)).code, 'PLAN_LIMIT_REACHED');
  assert.equal(members.length, 0);
  setSeatLimit(null);
  for (const email of ['a@example.pk', 'b@example.pk', 'c@example.pk', 'd@example.pk', 'e@example.pk']) assert.equal((await invite({ email, role: 'staff' })).status, 201);
});

test('the seat check runs after the ownership checks: a stranger hears 403 (not a plan message) and an owner of another store is not counted against this one', async () => {
  setSeatLimit(0);
  const stranger = await invite({ email: 'x@example.pk', role: 'staff' }, { token: tokens.stranger });
  assert.equal(stranger.status, 403);
  assert.equal((await json(stranger)).code, undefined, 'the plain 403 of a store that is not yours');
  setSeatLimit(1);
  seedMember(MANAGER, 'manager');
  assert.equal((await invite({ email: 'x@example.pk', role: 'staff' }, { token: tokens.ownerB, store: STORE_B })).status, 201, 'seats are counted per store');
});

test('enabling a disabled member takes a seat again: a full team refuses it 403 PLAN_LIMIT_REACHED', async () => {
  setSeatLimit(1);
  const disabled = seedMember(STAFF, 'staff', 'disabled');
  assert.equal((await invite({ email: 'new1@example.pk', role: 'staff' })).status, 201);
  const res = await member('enable', String(disabled._id), { revision: 0 });
  assert.equal(res.status, 403);
  assert.equal((await json(res)).code, 'PLAN_LIMIT_REACHED');
  assert.equal(disabled.status, 'disabled');
  setSeatLimit(5);
  assert.equal((await member('enable', String(disabled._id), { revision: 0 })).status, 200);
  assert.equal(disabled.status, 'active');
});
