import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { ApiKey, AuditLog, Store, StoreMember, SubscriptionPlanModel, User } from '@/lib/services';
import { createStoreApiKey } from '../src/lib/api-key-service';
import { setPlanLoader } from '../src/lib/plan';
import { setPlanLockStore, withPlanLock, type PlanLockStore } from '../src/lib/plan-lock';
import { enableMember } from '../src/lib/team';

// BUG-S16-094: requests that arrive together must not all take the same free place of a plan. The models and the lock are in memory; no database.

const OWNER = '65a000000000000000000001';
const STORE = '65a000000000000000000011';
type Row = Record<string, any>;

const pause = () => new Promise((resolve) => setTimeout(resolve, 5));
const query = (value: () => unknown): any => {
  const q: any = { select: () => q, sort: () => q, lean: () => q, then: (ok: any, no: any) => pause().then(value).then(ok, no) };
  return q;
};

const saved: Array<() => void> = [];
function stub(model: any, name: string, value: unknown): void {
  const own = Object.prototype.hasOwnProperty.call(model, name);
  const old = model[name];
  model[name] = value;
  saved.push(() => {
    if (own) model[name] = old;
    else delete model[name];
  });
}

function memoryLock(): PlanLockStore & { held: Map<string, { token: string; until: Date }> } {
  const held = new Map<string, { token: string; until: Date }>();
  return {
    held,
    async acquire(key, token, now, until) {
      const row = held.get(key);
      if (row && row.until >= now) return false;
      held.set(key, { token, until });
      return true;
    },
    async release(key, token) {
      if (held.get(key)?.token === token) held.delete(key);
    },
  };
}

function plan(limits: Row): void {
  setPlanLoader(async () => ({ key: 'growth', name: 'Growth', status: 'active', limits: { stores: 3, products: 10, staffSeats: 3, cashierSeats: 3, apiKeys: 3, customDomain: true, ...limits } }) as any);
}

afterEach(() => {
  while (saved.length > 0) saved.pop()!();
  setPlanLoader(null);
  setPlanLockStore(null);
});

const outcome = (results: PromiseSettledResult<unknown>[]) => ({
  done: results.filter((r) => r.status === 'fulfilled').length,
  refused: results.filter((r) => r.status === 'rejected' && (r.reason as any).errorCode === 'PLAN_LIMIT_REACHED').length,
});

test('five API keys at once with one place left: one is made, four hear the plan limit', async () => {
  const lock = memoryLock();
  setPlanLockStore(lock);
  plan({ apiKeys: 3 });
  stub(SubscriptionPlanModel, 'find', () => query(() => []));
  const keys: Row[] = [{}, {}];
  stub(Store, 'findById', () => query(() => ({ _id: STORE, owner: OWNER })));
  stub(Store, 'findOne', () => query(() => ({ _id: STORE, owner: OWNER })));
  stub(ApiKey, 'countDocuments', () => query(() => keys.length));
  stub(ApiKey, 'create', async (row: Row) => {
    await pause();
    keys.push(row);
    return { ...row, _id: 'k' + keys.length, createdAt: new Date() };
  });
  stub(AuditLog, 'create', async () => ({}));

  const results = await Promise.allSettled([1, 2, 3, 4, 5].map((n) => createStoreApiKey(STORE, { userObjectId: OWNER, userId: OWNER, role: 'seller', auditActor: 'seller:' + OWNER } as any, { name: 'k' + n, scopes: [] })));
  assert.deepEqual(outcome(results), { done: 1, refused: 4 });
  assert.equal(keys.length, 3);
  assert.equal(lock.held.size, 0, 'the lock is given back, also after a refusal');
});

test('two disabled members enabled at once with one seat left: one gets it', async () => {
  setPlanLockStore(memoryLock());
  plan({ staffSeats: 2 });
  stub(SubscriptionPlanModel, 'find', () => query(() => []));
  stub(User, 'findById', () => query(() => null));
  const members: Row[] = [
    { _id: '65a0000000000000000000a1', store: STORE, role: 'staff', status: 'active', revision: 0 },
    { _id: '65a0000000000000000000a2', store: STORE, role: 'staff', status: 'disabled', revision: 0 },
    { _id: '65a0000000000000000000a3', store: STORE, role: 'staff', status: 'disabled', revision: 0 },
  ];
  stub(Store, 'findById', () => query(() => ({ _id: STORE, name: 'S', owner: OWNER })));
  stub(Store, 'findOne', () => query(() => ({ _id: STORE, name: 'S', owner: OWNER })));
  stub(StoreMember, 'findOne', (f: Row) => query(() => ({ ...members.find((m) => m._id === f._id) })));
  stub(StoreMember, 'countDocuments', () => query(() => members.filter((m) => m.status === 'active').length));
  stub(StoreMember, 'findOneAndUpdate', (f: Row, u: Row) =>
    query(() => {
      const row = members.find((m) => m._id === f._id && m.revision === f.revision && m.status === f.status);
      if (!row) return null;
      Object.assign(row, u.$set, { revision: row.revision + 1 });
      return { ...row };
    }),
  );
  stub(AuditLog, 'create', async () => ({}));

  const actor = { userObjectId: OWNER, userId: OWNER, role: 'seller' } as any;
  const results = await Promise.allSettled([enableMember(STORE, actor, members[1]!._id, 0), enableMember(STORE, actor, members[2]!._id, 0)]);
  assert.deepEqual(outcome(results), { done: 1, refused: 1 });
  assert.equal(members.filter((m) => m.status === 'active').length, 2);
});

test('another store or another kind does not wait, a dead holder ends with its lease, and a held lock says try again', async () => {
  const lock = memoryLock();
  setPlanLockStore(lock);
  const soon = new Date(Date.now() + 60_000);
  lock.held.set('products:' + STORE, { token: 'other', until: soon });
  assert.equal(await withPlanLock('products', 'another', async () => 1), 1);
  assert.equal(await withPlanLock('apiKeys', STORE, async () => 2), 2);
  let ran = false;
  await assert.rejects(withPlanLock('products', STORE, async () => { ran = true; }, 60), (err: any) => err.status === 409 && err.errorCode === 'PLAN_BUSY');
  assert.equal(ran, false);
  assert.equal(lock.held.get('products:' + STORE)?.token, 'other', 'a caller that gave up does not take the lock of the holder');
  lock.held.set('products:' + STORE, { token: 'dead', until: new Date(Date.now() - 1) });
  assert.equal(await withPlanLock('products', STORE, async () => 3), 3);
});

test('an error in the work gives the lock back and is passed on', async () => {
  const lock = memoryLock();
  setPlanLockStore(lock);
  await assert.rejects(withPlanLock('stores', OWNER, async () => { throw new Error('boom'); }), /boom/);
  assert.equal(lock.held.size, 0);
});
