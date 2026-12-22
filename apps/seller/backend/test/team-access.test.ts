// Team: who may call the team routes, the capability of the settings groups, the safe default. Split from test/team.test.ts (S13-B3); the shared stubs, hooks and helpers are in ./support/team-world.ts.
import { OWNER, MANAGER, STAFF, SUPPORT, STRANGER, STORE_A, STORE_B, StoreModel, MemberModel, type Row, stores, members, audits, outbox, tokens, settingsGET, workspaceGET, call, json, team, invite, member, accept, patch, seedMember, inviteAndToken } from './support/team-world';
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { NextRequest } from 'next/server';
import { resolveStoreAccess } from '../src/lib/data-plane';

// ============================================================================================================ who may call the team routes

const TEAM_CALLS: Array<[string, (token: string | null, extra?: Row) => Promise<Response>]> = [
  ['list', (token) => team({ token })],
  ['invite', (token) => invite({ email: 'z@example.pk', role: 'staff' }, { token })],
  ['role', (token, extra) => member('role', extra!.id, { role: 'staff', revision: 0 }, { token })],
  ['resend', (token, extra) => member('resend', extra!.id, { revision: 0 }, { token })],
  ['disable', (token, extra) => member('disable', extra!.id, { revision: 0 }, { token })],
  ['enable', (token, extra) => member('enable', extra!.id, { revision: 0 }, { token })],
  ['remove', (token, extra) => member('remove', extra!.id, { revision: 0 }, { token })],
];

test('a manager, staff and support member cannot call ANY team route: 403 CAPABILITY_DENIED, and nothing changes', async () => {
  const target = seedMember(STAFF, 'staff');
  seedMember(MANAGER, 'manager');
  seedMember(SUPPORT, 'support');
  const before = JSON.stringify(members);
  for (const who of ['manager', 'staff', 'support']) {
    for (const [name, run] of TEAM_CALLS) {
      const res = await run(tokens[who]!, { id: String(target._id) });
      assert.equal(res.status, 403, who + ' ' + name);
      assert.equal((await json(res)).code, 'CAPABILITY_DENIED', who + ' ' + name);
    }
  }
  assert.equal(JSON.stringify(members), before, 'not a field of a member changed');
  assert.equal(audits.length, 0);
  assert.equal(outbox.length, 0);
});

test('an invited member, a disabled member and a stranger are refused on every team route; no login is 401; an admin session is 403', async () => {
  const target = seedMember(STAFF, 'staff');
  seedMember(MANAGER, 'manager', 'disabled');
  seedMember(SUPPORT, 'support', 'invited', { user: undefined });
  for (const who of ['manager', 'support', 'stranger']) {
    for (const [name, run] of TEAM_CALLS) assert.equal((await run(tokens[who]!, { id: String(target._id) })).status, 403, who + ' ' + name);
  }
  for (const [name, run] of TEAM_CALLS) {
    assert.equal((await run(null, { id: String(target._id) })).status, 401, 'no login ' + name);
    assert.equal((await run(tokens.admin!, { id: String(target._id) })).status, 403, 'admin ' + name);
  }
  assert.equal(target.status, 'active');
  assert.equal(members.length, 3);
});

test('isolation: Seller B cannot read or change Store A team, a member id of Store A under Store B is 404, a malformed id is 404', async () => {
  const target = seedMember(STAFF, 'staff');
  for (const [name, run] of TEAM_CALLS) {
    const foreign = await run(tokens.ownerB!, { id: String(target._id) });
    assert.equal(foreign.status, 403, 'store A with B session: ' + name);
  }
  // B's own store, A's member id: a foreign record is a 404 (existence is not revealed).
  for (const action of ['role', 'resend', 'disable', 'enable', 'remove'] as const) {
    const res = await member(action, String(target._id), action === 'role' ? { role: 'staff', revision: 0 } : { revision: 0 }, { token: tokens.ownerB, store: STORE_B });
    assert.equal(res.status, 404, action);
  }
  assert.equal((await member('remove', 'nope', { revision: 0 })).status, 404);
  assert.equal((await team({ store: 'nope' })).status, 404);
  assert.equal((await team({ token: tokens.ownerB, store: STORE_B })).status, 200, "B's own list");
  assert.deepEqual((await json(await team({ token: tokens.ownerB, store: STORE_B }))).members, [], "A's member never shows in B's list");
  assert.equal(target.status, 'active');
  assert.equal(members.length, 1);
  assert.equal(JSON.stringify(await json(await team({ token: tokens.ownerB, store: STORE_B }))).includes(String(target._id)), false);
});

test('the store in the path and the x-store-id header must agree: a header naming another store is 403', async () => {
  const res = await team({ headers: { 'x-store-id': STORE_B } });
  assert.equal(res.status, 403);
});

test('the routes read nothing before the session and the body are checked: no login and a bad body never reach the database', async () => {
  let reads = 0;
  const original = MemberModel.find;
  MemberModel.find = (...args: unknown[]) => {
    reads += 1;
    return original(...args);
  };
  assert.equal((await team({ token: null })).status, 401);
  assert.equal((await invite({ email: 'bad', role: 'staff' })).status, 400);
  assert.equal(reads, 0);
});

// ============================================================================================================ the capability of the settings groups

test('the tax group: the owner and a manager may change it; staff and support may not (403 CAPABILITY_DENIED) and nothing is written', async () => {
  seedMember(MANAGER, 'manager');
  seedMember(STAFF, 'staff');
  seedMember(SUPPORT, 'support');
  const owner = await patch({ tax: { enabled: true, ratePercent: 17, mode: 'inclusive', label: 'GST' } }, 'owner');
  assert.equal(owner.status, 200);
  assert.deepEqual(stores[STORE_A]!.storefront.tax, { enabled: true, ratePercent: 17, mode: 'inclusive', label: 'GST' });
  assert.equal(audits.at(-1)!.details.actorRole, 'owner');
  const manager = await patch({ tax: { ratePercent: 5 } }, 'manager');
  assert.equal(manager.status, 200);
  assert.equal(stores[STORE_A]!.storefront.tax.ratePercent, 5);
  assert.equal(audits.at(-1)!.actorId, 'seller:' + MANAGER + ':manager', 'S8-B3: a member action records the user id AND the role');
  assert.equal(audits.at(-1)!.details.actorRole, 'manager');
  assert.deepEqual(audits.at(-1)!.details.groups, ['tax']);
  for (const who of ['staff', 'support']) {
    const res = await patch({ tax: { ratePercent: 99 } }, who);
    assert.equal(res.status, 403, who);
    assert.equal((await json(res)).code, 'CAPABILITY_DENIED', who);
  }
  assert.equal(stores[STORE_A]!.storefront.tax.ratePercent, 5, 'staff and support wrote nothing');
});

test('an invited or removed member and a stranger cannot change the tax; Seller B cannot change Store A tax', async () => {
  seedMember(MANAGER, 'manager', 'invited', { user: undefined });
  assert.equal((await patch({ tax: { enabled: true, ratePercent: 17 } }, 'manager')).status, 403);
  assert.equal((await patch({ tax: { enabled: true, ratePercent: 17 } }, 'stranger')).status, 403);
  assert.equal((await patch({ tax: { enabled: true, ratePercent: 17 } }, 'ownerB')).status, 403);
  assert.equal(stores[STORE_A]!.storefront.tax, undefined);
});

test('a manager cannot change payments, fraud, domain or payout, alone or with the tax group in the same save; nothing is written', async () => {
  seedMember(MANAGER, 'manager');
  const before = JSON.stringify(stores[STORE_A]);
  for (const body of [
    { payments: { codEnabled: true } },
    { fraud: { codConfirmation: 'all' } },
    { domain: { redirectToCustomDomain: true } },
    { tax: { enabled: true, ratePercent: 17 }, payments: { codEnabled: true } },
    { tax: { enabled: true, ratePercent: 17 }, fraud: { codConfirmation: 'all' } },
  ]) {
    const res = await patch(body, 'manager');
    assert.equal(res.status, 403, JSON.stringify(body));
    assert.equal((await json(res)).code, 'CAPABILITY_DENIED', JSON.stringify(body));
  }
  assert.equal(JSON.stringify(stores[STORE_A]), before);
  // The owner still may.
  assert.equal((await patch({ payments: { codEnabled: true } }, 'owner')).status, 200);
});

test('a manager may change the general groups (profile); staff and support may not; a manager never reads the payout account back', async () => {
  seedMember(MANAGER, 'manager');
  seedMember(STAFF, 'staff');
  stores[STORE_A]!.payoutDetails = { method: 'bank', accountTitle: 'Zara Lawn', accountNumber: '12345678901234', bankName: 'HBL' };
  const res = await patch({ profile: { description: 'Lawn and chiffon' } }, 'manager');
  assert.equal(res.status, 200);
  const body = await json(res);
  assert.equal(body.settings.profile.description, 'Lawn and chiffon');
  assert.equal(body.settings.payout, null, 'payouts are owner-only: not even the masked account is answered');
  assert.equal(JSON.stringify(body).includes('1234'), false);
  assert.equal((await patch({ profile: { description: 'x' } }, 'staff')).status, 403);
  assert.equal((await patch({ payout: null }, 'manager')).status, 403, 'removing the payout account is owner-only too');
  assert.equal(stores[STORE_A]!.payoutDetails.accountTitle, 'Zara Lawn');
});

test('the plan check of a settings save is the OWNER plan, whoever saves, and the compare-and-set filter names the store owner', async () => {
  seedMember(MANAGER, 'manager');
  const seen: Row[] = [];
  const original = StoreModel.findOneAndUpdate;
  StoreModel.findOneAndUpdate = (filter: any, ...rest: unknown[]) => {
    seen.push(filter);
    return original(filter, ...rest);
  };
  assert.equal((await patch({ tax: { enabled: true, ratePercent: 10 } }, 'manager')).status, 200);
  assert.equal(String(seen[0]!.owner), OWNER, 'not the manager: the store owner');
  assert.equal(String(seen[0]!._id), STORE_A);
});

// ============================================================================================================ the safe default for routes not swept yet

test('a member is refused 403 NOT_OWNER_YET by a route that names no capability (the resolver default): an owner is unchanged', async () => {
  seedMember(MANAGER, 'manager');
  // S8-B3 gave the settings read the capability store.view, so the default is asked of the resolver itself, with no capability.
  const ask = (userId: string) =>
    resolveStoreAccess(
      new NextRequest('http://seller.test/api/x', { headers: { 'x-store-id': STORE_A } }),
      { userId, userObjectId: new mongoose.Types.ObjectId(userId), role: 'seller', actor: 'seller', tokenVersion: 0 },
      null,
    );
  await assert.rejects(ask(MANAGER), (err: any) => err.status === 403 && err.errorCode === 'NOT_OWNER_YET');
  assert.equal((await ask(OWNER)).isOwner, true);
  await assert.rejects(ask(STRANGER), (err: any) => err.status === 403 && err.errorCode === undefined);
  const asMember = await call(settingsGET, 'GET', '/api/stores/' + STORE_A + '/settings', { token: tokens.manager });
  assert.equal(asMember.status, 200, 'a manager reads the settings through store.view');
  const asOwner = await call(settingsGET, 'GET', '/api/stores/' + STORE_A + '/settings', { token: tokens.owner });
  assert.equal(asOwner.status, 200);
  const stranger = await call(settingsGET, 'GET', '/api/stores/' + STORE_A + '/settings', { token: tokens.stranger });
  assert.equal(stranger.status, 403);
  assert.equal((await json(stranger)).code, undefined);
});

test('a staff member never sees another store: Store B is 403 for them on the team list, the settings and the tax, and their own store list has Store A only', async () => {
  seedMember(STAFF, 'staff');
  assert.equal((await team({ token: tokens.staff, store: STORE_B })).status, 403);
  assert.equal((await patch({ tax: { enabled: true, ratePercent: 1 } }, 'staff', STORE_B)).status, 403);
  assert.equal((await call(settingsGET, 'GET', '/api/stores/' + STORE_B + '/settings', { token: tokens.staff, store: STORE_B })).status, 403);
  const workspace = await json(await call(workspaceGET, 'GET', '/api/workspace', { token: tokens.staff }));
  assert.deepEqual(workspace.stores.map((s: Row) => s.id), [STORE_A]);
  assert.equal(stores[STORE_B]!.storefront.tax, undefined);
});

test('an invited (not accepted) member has no access to anything: the token alone gives no session and the row gives no role', async () => {
  const { raw } = await inviteAndToken('new@zara.pk', 'manager');
  // The invitee signs in as an unrelated account and tries the store directly: no row for that user, so a stranger.
  assert.equal((await patch({ tax: { enabled: true, ratePercent: 17 } }, 'invitee')).status, 403);
  assert.equal((await team({ token: tokens.invitee })).status, 403);
  assert.equal((await call(workspaceGET, 'GET', '/api/workspace', { token: tokens.invitee }).then(json)).stores.length, 0);
  void raw;
});

test('an accepted manager works end to end: accepts, changes the tax, cannot call the team, and loses access the moment the owner disables them', async () => {
  const { id, raw } = await inviteAndToken('new@zara.pk', 'manager');
  assert.equal((await accept(raw)).status, 200);
  assert.equal((await patch({ tax: { enabled: true, ratePercent: 17 } }, 'invitee')).status, 200);
  assert.equal((await team({ token: tokens.invitee })).status, 403);
  const row = members.find((m) => String(m._id) === id)!;
  assert.equal((await member('disable', id, { revision: row.revision })).status, 200);
  assert.equal((await patch({ tax: { enabled: false } }, 'invitee')).status, 403);
  assert.equal(stores[STORE_A]!.storefront.tax.enabled, true);
});
