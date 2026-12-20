import type { QueryKind } from './stale';

/** Whose data a cache holds. A seller: the user and the store. An admin: the admin and their level. */
export type KeyScope = { app: 'seller'; userId: string; storeId: string } | { app: 'admin'; adminId: string; level: string };

export function scopeKey(scope: KeyScope): readonly [string, string, string] {
  return scope.app === 'seller' ? [scope.app, scope.userId, scope.storeId] : [scope.app, scope.adminId, scope.level];
}

/** A short 53-bit hash (cyrb53). Not for security: it keeps search text, phone numbers and emails out of the keys. */
function hash(text: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    a = Math.imul(a ^ code, 2654435761);
    b = Math.imul(b ^ code, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/**
 * The only key builder: [app, who, where, kind, hash of the rest]. Invalidation matches up to `kind`. The rest (URL, page,
 * filters) is always hashed, so a key can never hold a token or a customer's details.
 */
export function queryKey(scope: KeyScope, kind: QueryKind, ...parts: readonly unknown[]): readonly unknown[] {
  return [...scopeKey(scope), kind, hash(JSON.stringify(parts))];
}

export function kindKey(scope: KeyScope, kind: QueryKind): readonly unknown[] {
  return [...scopeKey(scope), kind];
}
