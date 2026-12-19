"use client";

import Link from "next/link";
import { ChevronRight, CreditCard, Megaphone, Palette, Percent, Trash2, Users, type LucideIcon } from "lucide-react";
import { useCapabilities } from "@/components/dashboard/capabilities";
import { visibleHubGroups } from "@/lib/settings-hub";

const ICONS: Record<string, LucideIcon> = { appearance: Palette, banner: Megaphone, commission: Percent, plans: CreditCard, users: Users, retention: Trash2 };

/**
 * Sprint 15 phase 9: the top of /settings. The platform's settings live on their own pages; this lists them in three plain groups, each card one link with what
 * the page is for. Only the pages this admin level may open are shown.
 */
export function SettingsHub() {
  const groups = visibleHubGroups(useCapabilities());
  if (groups.length === 0) return null;
  return (
    <div className="grid gap-6 lg:grid-cols-3" data-slot="settings-hub">
      {groups.map((group) => (
        <section key={group.title} aria-labelledby={"hub-" + group.title} className="flex min-w-0 flex-col gap-3">
          <h2 id={"hub-" + group.title} className="text-sm font-medium text-muted-foreground">
            {group.title}
          </h2>
          <ul className="flex flex-col gap-3">
            {group.cards.map((card) => {
              const Icon = ICONS[card.key] ?? ChevronRight;
              return (
                <li key={card.key}>
                  <Link
                    href={card.href}
                    data-hub-card={card.key}
                    className="group flex min-h-11 items-start gap-3 rounded-xl border border-border bg-card p-4 transition-[border-color,background-color] hover:border-primary-ink/30 hover:bg-muted/40 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none motion-reduce:transition-none"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary-ink">
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="text-sm font-semibold text-foreground">{card.title}</span>
                      <span className="text-sm text-muted-foreground">{card.description}</span>
                    </span>
                    <ChevronRight className="mt-2.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
