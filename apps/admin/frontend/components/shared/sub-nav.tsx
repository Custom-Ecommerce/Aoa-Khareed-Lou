"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCapabilities } from "@/components/dashboard/capabilities";

export interface SubNavItem {
  href: string;
  label: string;
  /** The capability the page needs; a level without it does not see the link. */
  capability: string;
}

/**
 * Sprint 15 phase 9: links between pages that belong together (plans and their payments). Real links with `aria-current`, 44 px on a phone. Shown only when
 * the level can open at least two of them, so it never offers a page that would refuse.
 */
export function SubNav({ label, items }: { label: string; items: readonly SubNavItem[] }) {
  const pathname = usePathname();
  const capabilities = useCapabilities();
  const visible = items.filter((item) => capabilities === null || capabilities.includes(item.capability));
  if (visible.length < 2) return null;
  return (
    <nav aria-label={label}>
      <ul className="inline-flex flex-wrap gap-1 rounded-xl border border-border bg-muted/40 p-1">
        {visible.map((item) => {
          const current = pathname === item.href;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={current ? "page" : undefined}
                className={
                  "inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-medium focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none md:min-h-9 " +
                  (current ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground")
                }
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** The plans page and the payments page. */
export const SUBSCRIPTION_PAGES: readonly SubNavItem[] = [
  { href: "/subscriptions", label: "Plans", capability: "plans.read" },
  { href: "/subscription-payments", label: "Payments", capability: "payments.read" },
];
