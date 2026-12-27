import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { HttpError, isDuplicateKeyError } from '@/lib/http';

/**
 * BUG-S16-094: one add at a time under a plan limit. "Count, then write" lets several requests that arrive together all count the same free
 * place and all take it, so a plan of 3 stores ended with 5. Every add under a limit runs its check AND its write inside withPlanLock.
 *
 * The lock is one document per counted thing (the owner's stores, a store's products, keys or seats) with an end time, so a process that dies
 * holding it blocks nobody for longer than the lease. The unique _id decides who gets it. Without an open connection (a unit test) it does nothing.
 */

export type PlanLockKind = 'stores' | 'products' | 'staffSeats' | 'cashierSeats' | 'apiKeys';

export interface PlanLockStore {
  /** True when the lock was free, or its lease had ended, and is now held by `token`. */
  acquire(key: string, token: string, now: Date, until: Date): Promise<boolean>;
  release(key: string, token: string): Promise<void>;
}

export const PLAN_LOCK_LEASE_MS = 30_000;
export const PLAN_LOCK_WAIT_MS = 10_000;

interface LockRow {
  _id: string;
  token: string;
  until: Date;
}

const rows = () => mongoose.connection.collection<LockRow>('planlocks');

const databaseStore: PlanLockStore = {
  async acquire(key, token, now, until) {
    try {
      // A held lock does not match, so the upsert tries to insert the same _id and the duplicate key says "held".
      await rows().updateOne({ _id: key, until: { $lt: now } }, { $set: { token, until } }, { upsert: true });
      return true;
    } catch (err) {
      if (isDuplicateKeyError(err)) return false;
      throw err;
    }
  },
  async release(key, token) {
    await rows().deleteOne({ _id: key, token });
  },
};

let storeOverride: PlanLockStore | null = null;

/** Test seam: replaces the database (null puts it back). */
export function setPlanLockStore(store: PlanLockStore | null): void {
  storeOverride = store;
}

/** Runs `work` (the limit check and the write) while no other add of the same kind for the same owner or store runs. */
export async function withPlanLock<T>(kind: PlanLockKind, ownerOrStoreId: string, work: () => Promise<T>, waitMs: number = PLAN_LOCK_WAIT_MS): Promise<T> {
  const store = storeOverride ?? (mongoose.connection.readyState === 1 && mongoose.connection.db !== undefined ? databaseStore : null);
  if (store === null) return work();

  const key = kind + ':' + ownerOrStoreId;
  const token = randomUUID();
  const giveUpAt = Date.now() + waitMs;
  for (;;) {
    const now = new Date();
    if (await store.acquire(key, token, now, new Date(now.getTime() + PLAN_LOCK_LEASE_MS))) break;
    if (Date.now() >= giveUpAt) throw new HttpError(409, 'Another change is still being saved. Please try again.', 'PLAN_BUSY');
    await new Promise((resolve) => setTimeout(resolve, 30 + Math.random() * 70));
  }
  try {
    return await work();
  } finally {
    // The work is done or refused either way; a lock that could not be removed ends with its lease.
    await store.release(key, token).catch((err: unknown) => {
      console.error('[seller-backend] could not release a plan lock', { kind, error: err instanceof Error ? err.name : 'unknown' });
    });
  }
}
