import type { QueryKind } from '@markaz/web-query';

/**
 * Which stale-time class a `useDashboardFetch` URL belongs to (packages/web-query/src/stale.ts). A URL that is not listed is
 * 'other': read again every time.
 */
const PREFIXES: readonly (readonly [string, QueryKind])[] = [
  ['/api/dashboard/inventory', 'inventory'],
  ['/api/dashboard/discounts', 'discounts'],
  ['/api/proxy/categories', 'categories'],
];

export function kindOfUrl(url: string): QueryKind {
  const path = url.split('?')[0];
  return PREFIXES.find(([prefix]) => path === prefix || path.startsWith(prefix + '/'))?.[1] ?? 'other';
}
