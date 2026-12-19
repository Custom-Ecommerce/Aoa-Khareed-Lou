"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, ExternalLink, Palette } from "lucide-react";
import type { StoreReadiness } from "@markaz/contracts/store-settings";
import { OnboardingChecklist, readinessHref, statusChip } from "@/components/dashboard/OnboardingChecklist";
import { CopyButton } from "@/components/dashboard/shared/CopyButton";
import { SectionCard } from "@/components/dashboard/shared/SectionCard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useActiveStoreId, useDashboard, useStoreHref } from "@/lib/dashboard-context";
import { useStoreFetch } from "@/lib/hooks/use-store-fetch";
import { canFixReadiness, roleCan } from "@/lib/role-access";
import { storeUrl } from "@/lib/store-url";
import { cn } from "@/lib/utils";

const CHIP_TONE = {
  success: "bg-success/15 text-success",
  warning: "bg-warning/15 text-foreground",
  neutral: "bg-muted text-muted-foreground",
} as const;

/** What the seller sees first on Online store: whether the store is live, its address, the theme in use, and what still needs doing. */
export function StoreOverview({ themeName, onChangeTheme }: { themeName: string; onChangeTheme: () => void }) {
  const storeId = useActiveStoreId();
  const href = useStoreHref();
  const storeFetch = useStoreFetch();
  const { activeStore } = useDashboard();
  const role = activeStore.role;
  const canRead = roleCan(role, "settings.read");
  const [readiness, setReadiness] = useState<StoreReadiness | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const res = await storeFetch(`/api/proxy/stores/${encodeURIComponent(storeId)}/readiness`, { cache: "no-store" });
      if (!res.ok) {
        setFailed(true);
        return;
      }
      setReadiness((await res.json()) as StoreReadiness);
    } catch {
      setFailed(true);
    }
  }, [storeFetch, storeId]);

  useEffect(() => {
    if (canRead) void load();
  }, [canRead, load]);

  const address = storeUrl(activeStore.slug);
  const live = (readiness?.status ?? activeStore.status) === "active";
  const chip = statusChip(readiness?.status ?? activeStore.status, false);
  const open = readiness?.items.filter((item) => !item.ok && !item.optional) ?? [];
  const warnings = readiness?.warnings ?? [];

  return (
    <div className="flex flex-col gap-4">
      <SectionCard
        title="Your store"
        description={live ? "Shoppers can visit and buy right now." : "Shoppers cannot see your store yet. You can still preview it."}
        headerAction={<span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", CHIP_TONE[chip.tone])}>{chip.label}</span>}
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <p className="min-w-0 flex-1 break-all rounded-lg border bg-muted/40 px-3 py-2 font-mono text-sm" dir="ltr">
              {address}
            </p>
            <div className="flex gap-2">
              <CopyButton value={address} what="the store address" label="Copy link" />
              {live ? (
                <Button variant="outline" className="h-11 md:h-9" render={<a href={address} target="_blank" rel="noopener noreferrer" />}>
                  <ExternalLink aria-hidden="true" /> Open store<span className="sr-only"> (opens in a new tab)</span>
                </Button>
              ) : null}
            </div>
          </div>
          {activeStore.domain ? (
            <p className="text-sm text-muted-foreground">
              Own domain: <span className="font-mono text-foreground">{activeStore.domain}</span>.{" "}
              <Link href={href("/domain")} className="inline-flex min-h-11 items-center font-medium text-primary-ink underline underline-offset-4 md:min-h-0">
                Domain settings
              </Link>
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              Want your own address, like shop.yourbrand.pk?{" "}
              <Link href={href("/domain")} className="inline-flex min-h-11 items-center font-medium text-primary-ink underline underline-offset-4 md:min-h-0">
                Set up a domain
              </Link>
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <p className="flex items-center gap-2 text-sm">
              <Palette className="size-4 text-muted-foreground" aria-hidden="true" />
              <span className="text-muted-foreground">Theme:</span> <span className="font-medium">{themeName}</span>
            </p>
            <Button type="button" variant="outline" className="h-11 md:h-9" onClick={onChangeTheme}>
              Change theme
            </Button>
          </div>
        </div>
      </SectionCard>

      {!canRead ? null : readiness === null && !failed ? (
        <Skeleton role="status" aria-label="Checking your store" className="h-24 w-full rounded-2xl" />
      ) : failed ? (
        <p role="alert" className="text-sm text-muted-foreground">
          The store check could not be loaded.{" "}
          <button type="button" className="min-h-11 font-medium text-primary-ink underline underline-offset-4 md:min-h-0" onClick={() => void load()}>
            Try again
          </button>
        </p>
      ) : readiness && !live ? (
        <OnboardingChecklist initial={readiness} />
      ) : readiness ? (
        <SectionCard title="Store health" description="What a shopper needs to buy from you.">
          {open.length === 0 && warnings.length === 0 ? (
            <p className="flex items-center gap-2 text-sm">
              <CheckCircle2 className="size-5 text-success" aria-hidden="true" /> Everything a shopper needs is set up.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {open.map((item) => (
                <li key={item.key} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-warning/15 px-3 py-2 text-sm">
                  <span className="flex items-center gap-2">
                    <AlertTriangle className="size-4 shrink-0" aria-hidden="true" /> {item.label}
                  </span>
                  {canFixReadiness(role, item.tab) ? (
                    <Link href={readinessHref(item.tab, href)} className="inline-flex min-h-11 items-center font-medium underline underline-offset-4 md:min-h-0">
                      Fix this
                    </Link>
                  ) : null}
                </li>
              ))}
              {warnings.map((warning) => (
                <li key={warning.key} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-warning/15 px-3 py-2 text-sm">
                  <span className="flex items-center gap-2">
                    <AlertTriangle className="size-4 shrink-0" aria-hidden="true" /> {warning.label}
                  </span>
                  <Link href={readinessHref(warning.tab, href)} className="inline-flex min-h-11 items-center font-medium underline underline-offset-4 md:min-h-0">
                    Add stock
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      ) : null}
    </div>
  );
}
