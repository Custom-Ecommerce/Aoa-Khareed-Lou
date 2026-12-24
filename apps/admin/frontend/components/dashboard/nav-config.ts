export type NavIconKey = "overview" | "stores" | "products" | "sellers" | "subscriptions" | "commission" | "sync" | "audit" | "settings" | "banner" | "appearance" | "content";

export interface NavItem {
  label: string;
  href: string;
  icon: NavIconKey;
  /** live: the page exists and the item is a link. soon: the page is built in the named phase. */
  status: "live" | "soon";
  phase?: string;
  /** Sprint 6 (S6-B6): the capability the page needs. The server enforces it; the console only hides what the level cannot use. */
  capability?: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Operations",
    items: [
      { label: "Overview", href: "/", icon: "overview", status: "live", capability: "overview.read" },
      { label: "Stores", href: "/stores", icon: "stores", status: "live", capability: "stores.read" },
      { label: "Products", href: "/products", icon: "products", status: "live", capability: "products.moderate" },
      { label: "Reviews", href: "/reviews", icon: "products", status: "live", capability: "reviews.moderate" },
      { label: "Orders", href: "/orders", icon: "stores", status: "live", capability: "orders.read" },
      { label: "Sellers", href: "/sellers", icon: "sellers", status: "live", capability: "sellers.read" },
      { label: "Support", href: "/support", icon: "sellers", status: "live", capability: "tickets.read" },
      { label: "Contact", href: "/contact", icon: "stores", status: "live", capability: "contact.read" },
      // Sprint 15 phase 3: the marketing site's words and pictures. Every level may read; who may edit and publish is decided per section by the server.
      { label: "Site content", href: "/site-content", icon: "content", status: "live", capability: "content.read" },
    ],
  },
  {
    label: "Commerce",
    items: [
      { label: "Subscriptions", href: "/subscriptions", icon: "subscriptions", status: "live", capability: "plans.read" },
      { label: "Subscription payments", href: "/subscription-payments", icon: "subscriptions", status: "live", capability: "payments.read" },
      { label: "Commission", href: "/commission", icon: "commission", status: "live", capability: "commission.read" },
      { label: "Referrals", href: "/referrals", icon: "sellers", status: "live", capability: "referrals.read" },
    ],
  },
  {
    label: "Platform",
    items: [
      { label: "Sync", href: "/sync", icon: "sync", status: "live", capability: "sync.read" },
      { label: "Audit log", href: "/audit", icon: "audit", status: "live", capability: "audit.read" },
      { label: "Settings", href: "/settings", icon: "settings", status: "live", capability: "settings.read" },
      // Sprint 15a: the platform default theme (named "Platform theme" so "Appearance" means the personal picker on the Account page). Everyone who may read the settings may see it; only an owner may change it.
      { label: "Appearance", href: "/settings/appearance", icon: "appearance", status: "live", capability: "settings.read" },
      // S11-B9c (D-132). Everyone who may read the settings may see it; only an owner may change it.
      { label: "Platform banner", href: "/platform-banner", icon: "banner", status: "live", capability: "settings.read" },
      { label: "Admin users", href: "/users", icon: "sellers", status: "live", capability: "users.manage" },
      { label: "Retention", href: "/retention", icon: "settings", status: "live", capability: "settings.write" },
    ],
  },
];

/** The page title for the header, from the navigation entry that owns the path. */
export function pageTitleFor(pathname: string): string {
  // The longest matching address wins, so /settings/appearance is "Appearance" and not "Settings".
  let best: { label: string; length: number } | null = null;
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      const match = item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(item.href + "/");
      if (match && (best === null || item.href.length > best.length)) best = { label: item.label, length: item.href.length };
    }
  }
  if (pathname === "/account" || pathname.startsWith("/account/")) return "Account";
  return best?.label ?? "Console";
}

/** The groups a level can use: an item whose capability is missing is hidden, and a group with no item left disappears. null keeps everything (the session has not said yet). */
export function visibleNavGroups(capabilities: readonly string[] | null): NavGroup[] {
  if (capabilities === null) return NAV_GROUPS;
  return NAV_GROUPS.map((group) => ({ ...group, items: group.items.filter((item) => item.capability === undefined || capabilities.includes(item.capability)) })).filter((group) => group.items.length > 0);
}

/** Where a level lands: the overview when it may read it, else the first page it can use. */
export function homeFor(capabilities: readonly string[] | null): string {
  const first = visibleNavGroups(capabilities).flatMap((group) => group.items).find((item) => item.status === "live");
  return first?.href ?? "/login";
}

/** The navigation entry that owns a path: the longest matching address. */
function owningItem(pathname: string): NavItem | null {
  let best: NavItem | null = null;
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      const match = item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(item.href + "/");
      if (match && (best === null || item.href.length > best.href.length)) best = item;
    }
  }
  return best;
}

/**
 * Sprint 15 phase 9: the capability the page at a path needs (from its navigation entry), or null when it needs none (the account page, an unknown path).
 * The server enforces every capability; the console uses this only to show a clear "no permission" page instead of a failed read.
 */
export function capabilityFor(pathname: string): string | null {
  return owningItem(pathname)?.capability ?? null;
}

/**
 * True at the start address for a level that lands somewhere else: the overview page sends it there itself, and a gate that replaced the page would stop that
 * redirect (a support admin saw "You cannot open this page" right after signing in). A level with no page at all has nowhere to go: false.
 */
export function startSendsOn(pathname: string, capabilities: readonly string[] | null): boolean {
  return pathname === "/" && capabilities !== null && visibleNavGroups(capabilities).length > 0 && homeFor(capabilities) !== "/";
}

export interface Crumb {
  label: string;
  /** null: the page you are on. */
  href: string | null;
}

/** Pages reached from another page: their breadcrumb starts with that page. */
const PARENT: Record<string, string> = {
  "/settings/appearance": "/settings",
  "/platform-banner": "/settings",
  "/retention": "/settings",
  "/users": "/settings",
  "/subscription-payments": "/subscriptions",
};

/** What one record under a list is called in the breadcrumb (/stores/abc is "Store"). */
const DETAIL: Record<string, string> = {
  "/stores": "Store",
  "/site-content": "Section",
};

function itemByHref(href: string): NavItem | null {
  for (const group of NAV_GROUPS) for (const item of group.items) if (item.href === href) return item;
  return null;
}

/** Sprint 15 phase 9: the breadcrumb in the top bar. The last crumb is the page you are on (no link); the ones before it link back. */
export function breadcrumbFor(pathname: string): Crumb[] {
  if (pathname === "/account" || pathname.startsWith("/account/")) return [{ label: "Account", href: null }];
  const item = owningItem(pathname);
  if (item === null) return [{ label: "Console", href: null }];
  const trail: Crumb[] = [];
  const parent = PARENT[item.href] ? itemByHref(PARENT[item.href]) : null;
  if (parent !== null) trail.push({ label: parent.label, href: parent.href });
  if (pathname === item.href) {
    trail.push({ label: item.label, href: null });
  } else {
    trail.push({ label: item.label, href: item.href });
    trail.push({ label: DETAIL[item.href] ?? "Details", href: null });
  }
  return trail;
}
