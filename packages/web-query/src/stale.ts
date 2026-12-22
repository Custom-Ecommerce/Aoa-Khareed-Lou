/**
 * THE stale-time table. Every cached kind of data names one class here; nothing else in the portals sets a stale time.
 *
 * staleTime: how long an answer is shown without asking the server again.
 * gcTime:    how long it is kept after the last screen using it was left.
 * strict:    money and stock. An answer that was already older than its stale time when the screen opened is not shown at all
 *            (the screen shows its loading state until the new one arrives): a wrong figure is worse than a short wait.
 */
export const STALE_CLASSES = {
  live: { staleTime: 0, gcTime: 0, strict: true },
  money: { staleTime: 10_000, gcTime: 10_000, strict: true },
  lists: { staleTime: 60_000, gcTime: 5 * 60_000, strict: false },
  settings: { staleTime: 5 * 60_000, gcTime: 30 * 60_000, strict: false },
  counters: { staleTime: 60_000, gcTime: 5 * 60_000, strict: false },
} as const;

export const KIND_CLASS = {
  /** Anything not named: always asked again, so a forgotten entry is slow and never stale. */
  other: 'live',
  inventory: 'live',
  orderDetail: 'live',
  customerDetail: 'live',
  productDetail: 'live',
  articleDetail: 'live',
  pageDetail: 'live',
  readiness: 'live',
  /** The store settings form: no revision on a save, so a copy that is not fresh could overwrite another device's change. */
  storeSettings: 'live',
  /** The signed-in user's own profile and notification switches: forms, read fresh each time the page opens. */
  account: 'live',
  syncOps: 'live',
  /** Admin: one opened record (store, ticket, message). Read fresh each time it opens. */
  adminDetail: 'live',
  /** Admin: a form's source (platform settings, appearance, banner, a store limit, a site section). Forms are read fresh when they open, and never on tab focus. */
  adminForm: 'live',

  orders: 'money',
  products: 'money',
  discounts: 'money',
  returns: 'money',
  carts: 'money',
  earnings: 'money',
  commission: 'money',
  payouts: 'money',
  analytics: 'money',
  overview: 'money',
  subscription: 'money',
  referrals: 'money',

  customers: 'lists',
  reviews: 'lists',
  articles: 'lists',
  pages: 'lists',
  media: 'lists',
  team: 'lists',
  blocklist: 'lists',
  tickets: 'lists',
  inbox: 'lists',
  broadcast: 'lists',
  apiKeys: 'lists',
  audit: 'lists',
  sellers: 'lists',
  stores: 'lists',
  adminUsers: 'lists',

  categories: 'settings',
  settings: 'settings',
  themes: 'settings',
  plans: 'settings',
  domain: 'settings',
  platformSettings: 'settings',
  siteContent: 'settings',

  alertCount: 'counters',
  messageCount: 'counters',
} as const satisfies Record<string, keyof typeof STALE_CLASSES>;

export type QueryKind = keyof typeof KIND_CLASS;

export function timesFor(kind: QueryKind): { staleTime: number; gcTime: number; strict: boolean } {
  return STALE_CLASSES[KIND_CLASS[kind]];
}

/**
 * True when the cached answer must not be shown: a strict kind, already too old when this screen opened, and no newer answer
 * has arrived since (a failed re-read counts as none). `openedAt` is when the screen first asked for this key, so an answer that
 * was fresh then does not vanish from an open screen later.
 */
export function isTooOld(
  kind: QueryKind,
  answer: { data: unknown; dataUpdatedAt: number; isFetchedAfterMount: boolean; isError: boolean },
  openedAt: number,
): boolean {
  const { staleTime, strict } = timesFor(kind);
  if (!strict || answer.data === undefined) return false;
  if (openedAt - answer.dataUpdatedAt <= staleTime) return false;
  return !answer.isFetchedAfterMount || answer.isError;
}

/**
 * When a server-read answer counts as having been read. For a page's own first render (`hydrated` false) it is now: the answer was read for this
 * very document, however long a slow phone took to start. For a copy of a payload the browser replays later (the back button) it is the time the
 * server gave, never in the future, so an old copy is read again instead of being shown as fresh.
 */
export function seedUpdatedAt(readAt: number, now: number, hydrated: boolean): number {
  return hydrated ? Math.min(readAt, now) : now;
}
