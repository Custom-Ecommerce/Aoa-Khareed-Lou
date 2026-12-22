"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { useStoreQuery } from "@/lib/hooks/use-dashboard-fetch";
import { useStoreFetch } from "@/lib/hooks/use-store-fetch";
import { useDashboard, useStoreHref } from "@/lib/dashboard-context";
import { SectionCard } from "@/components/dashboard/shared/SectionCard";
import { PageHeader } from "@/components/dashboard/shared/PageHeader";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  canConnect,
  canSetRedirect,
  canVerify,
  checkedText,
  dnsSteps,
  domainFailure,
  nextStepText,
  readDomainState,
  redirectSettingBody,
  redirectText,
  STATUS_LABELS,
  type DomainState,
} from "@/lib/domain-view";
import { LoadingRows } from "@/components/dashboard/shared/LoadingRows";
import { CopyButton } from "@/components/dashboard/shared/CopyButton";
import { FormAlert } from "@/components/auth/AccountCard";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/** The three stages of connecting a domain, as the seller sees them. `at` is the stage in progress (3 = all done). */
function stageOf(state: DomainState): 1 | 2 | 3 {
  if (state.domain === null) return 1;
  return state.status === "verified" ? 3 : 2;
}

function Stages({ state }: { state: DomainState }) {
  const at = stageOf(state);
  const labels = ["Choose your domain", "Add the records", "Connected"];
  return (
    <ol className="grid grid-cols-3 gap-2" aria-label="Steps to connect a domain">
      {labels.map((label, index) => {
        const n = index + 1;
        const done = n < at || (n === 3 && at === 3);
        const current = n === at && !done;
        return (
          <li key={label} aria-current={current ? "step" : undefined} className={cn("flex flex-col gap-1.5 rounded-xl border p-3 text-sm", done && "border-success/40 bg-success/10", current && "border-primary-ink bg-primary/10")}>
            <span className={cn("flex size-6 items-center justify-center rounded-full text-xs font-semibold", done ? "bg-success text-white" : current ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")} aria-hidden="true">
              {done ? <Check className="size-3.5" /> : n}
            </span>
            <span className={cn("font-medium", !done && !current && "text-muted-foreground")}>{label}</span>
            <span className="sr-only">{done ? " (done)" : current ? " (now)" : " (later)"}</span>
          </li>
        );
      })}
    </ol>
  );
}

const TONE: Record<DomainState["status"], string> = {
  unset: "bg-muted text-muted-foreground",
  pending: "bg-warning/10 text-warning",
  verified: "bg-success/10 text-success",
  failed: "bg-destructive/10 text-destructive",
};

export default function DashboardDomainPage() {
  const storeFetch = useStoreFetch();
  const { store, storeId } = useDashboard();
  const href = useStoreHref();
  const [domain, setDomain] = useState("");
  const [busy, setBusy] = useState<"connect" | "verify" | "disconnect" | "redirect" | null>(null);
  const [writeError, setError] = useState<{ message: string; upgrade: boolean } | null>(null);
  const [confirmOff, setConfirmOff] = useState(false);

  const call = useCallback(
    async (path: string, init: RequestInit): Promise<DomainState | null> => {
      try {
        const res = await storeFetch(path, init);
        const data: unknown = await res.json().catch(() => null);
        if (!res.ok) {
          const failure = domainFailure(res.status, data);
          setError({ message: failure.message, upgrade: failure.upgrade });
          return null;
        }
        const next = readDomainState(data);
        if (next === null) setError({ message: "We could not read the answer. Please try again.", upgrade: false });
        return next;
      } catch {
        setError({ message: "Could not reach the server. Please try again.", upgrade: false });
        return null;
      }
    },
    [storeFetch],
  );

  // The page holds a form: no refresh on tab focus. Every write below is followed by a new read, so what is shown is what the server holds.
  const domainQuery = useStoreQuery<unknown>("domain", "/api/proxy/domain");
  const state: DomainState | null = domainQuery.data === null ? null : readDomainState(domainQuery.data);
  const loaded = !domainQuery.loading;
  const error = writeError ?? (domainQuery.error ? { message: domainQuery.error, upgrade: false } : null);

  if (!store) {
    return (
      <div className="flex min-w-0 flex-col gap-6">
        <PageHeader title="Domain" />
        <p className="text-sm text-muted-foreground">Store details could not be loaded. Try refreshing the page.</p>
      </div>
    );
  }

  async function connect() {
    if (!domain.trim()) return;
    setBusy("connect");
    setError(null);
    const next = await call("/api/proxy/domain/connect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ domain: domain.trim() }),
    });
    if (next) {
      setDomain("");
      await domainQuery.refetch();
    }
    setBusy(null);
  }

  async function verify() {
    setBusy("verify");
    setError(null);
    const next = await call("/api/proxy/domain/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    if (next) await domainQuery.refetch();
    setBusy(null);
  }

  async function disconnect() {
    setBusy("disconnect");
    setError(null);
    const next = await call("/api/proxy/domain/disconnect", { method: "POST" });
    if (next) {
      setConfirmOff(false);
      await domainQuery.refetch();
    }
    setBusy(null);
  }

  async function setRedirect(on: boolean) {
    setBusy("redirect");
    setError(null);
    const res = await storeFetch(`/api/proxy/stores/${encodeURIComponent(storeId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(redirectSettingBody(on)),
    }).catch(() => null);
    if (res && res.ok) await domainQuery.refetch();
    else setError({ message: "We could not save this. Please try again.", upgrade: false });
    setBusy(null);
  }

  const hasDomain = state?.domain != null;
  const checked = state ? checkedText(state.checkedAt) : null;
  const steps = state ? dnsSteps(state) : [];

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader title="Your own domain" description={`Show ${store.name} on your own web address, like shop.yourbrand.pk.`} />

      {error && (
        <FormAlert tone="error">
          {error.message}
          {error.upgrade ? (
            <>
              {" "}
              <Link href={href("/billing")} className="inline-flex min-h-11 items-center font-medium underline md:min-h-0">
                See plans
              </Link>
            </>
          ) : null}
        </FormAlert>
      )}

      {!loaded && <LoadingRows label="Loading the domain" rows={3} />}

      {state && state.planAllowsCustomDomain ? <Stages state={state} /> : null}

      {loaded && state === null && !error && <p className="text-sm text-destructive">We could not load your domain. Please refresh the page.</p>}

      {state && !state.planAllowsCustomDomain && (
        <SectionCard>
          <div className="flex flex-col gap-3">
            <p className="text-sm font-medium">A custom domain is part of the Growth plan.</p>
            <p className="text-sm text-muted-foreground">Upgrade your plan to use your own domain. Your store keeps working on its AoaKhareedLou address.</p>
            <Link href={href("/billing")} className="text-sm underline">
              See plans
            </Link>
          </div>
        </SectionCard>
      )}

      {state && hasDomain && (
        <SectionCard>
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <span className="text-sm font-mono break-all">{state.domain}</span>
              <span className={`text-xs font-medium rounded-full px-2.5 py-1 ${TONE[state.status]}`}>{STATUS_LABELS[state.status]}</span>
            </div>
            <p className="text-sm text-muted-foreground">{nextStepText(state)}</p>
            {state.failureMessage && state.status !== "unset" && <p className="text-sm text-destructive">{state.failureMessage}</p>}
            {state.vercelConfigured === false && state.status !== "verified" && (
              <p className="text-xs rounded-xl px-3 py-2 bg-warning/10 text-warning">
                Automatic domain setup is not switched on for this platform yet, so a check may pass here before the domain is live.
              </p>
            )}
            {checked && <p className="text-xs text-muted-foreground">{checked}</p>}

            {steps.length > 0 && state.status !== "verified" && (
              <ol className="list-decimal pl-5 text-sm text-muted-foreground flex flex-col gap-1">
                {steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            )}

            {state.dnsRecords.length > 0 && (
              <div className="flex flex-col gap-3">
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Records to add</p>
                {state.dnsRecords.map((r) => (
                  <div key={r.type + r.name} className="rounded-xl border p-3 text-sm">
                    <p className="mb-2 text-xs font-medium text-muted-foreground">
                      Record type <span className="font-mono text-foreground">{r.type}</span>
                    </p>
                    <dl className="flex flex-col gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <dt className="w-14 shrink-0 text-xs text-muted-foreground">Name</dt>
                        <dd className="min-w-0 flex-1 break-all font-mono">{r.name}</dd>
                        <CopyButton value={r.name} what={`the ${r.type} record name`} />
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <dt className="w-14 shrink-0 text-xs text-muted-foreground">Value</dt>
                        <dd className="min-w-0 flex-1 break-all font-mono">{r.value}</dd>
                        <CopyButton value={r.value} what={`the ${r.type} record value`} />
                      </div>
                    </dl>
                  </div>
                ))}
              </div>
            )}

            {canSetRedirect(state) && state.domain && (
              <label className="flex items-start gap-3 rounded-xl border p-3 text-sm">
                <input
                  type="checkbox"
                  className="mt-1 size-5"
                  checked={state.redirectToCustomDomain}
                  disabled={busy !== null}
                  onChange={(e) => void setRedirect(e.target.checked)}
                />
                <span>
                  <span className="block font-medium">Send visitors to my own domain</span>
                  <span className="block text-muted-foreground">{redirectText(state.redirectToCustomDomain, state.domain)}</span>
                </span>
              </label>
            )}

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              {canVerify(state) && (
                <Button onClick={verify} disabled={busy !== null} className="h-11 flex-1 md:h-9">
                  {busy === "verify" ? "Checking…" : "Check now"}
                </Button>
              )}
              {!confirmOff ? (
                <Button variant="outline" className="h-11 text-destructive md:h-9" onClick={() => setConfirmOff(true)} disabled={busy !== null}>
                  Disconnect
                </Button>
              ) : (
                <Button variant="destructive" className="h-11 md:h-9" onClick={disconnect} disabled={busy !== null}>
                  {busy === "disconnect" ? "Disconnecting…" : `Yes, disconnect ${state.domain}`}
                </Button>
              )}
            </div>
            {confirmOff && <p className="text-xs text-muted-foreground">Your store will go back to its AoaKhareedLou address only.</p>}
          </div>
        </SectionCard>
      )}

      {state && canConnect(state) && (
        <SectionCard>
          <div className="flex flex-col gap-4">
            <div>
              <Label htmlFor="domain-input" className="mb-1 block text-sm font-medium">{hasDomain ? "Use a different domain" : "Your domain (no https://)"}</Label>
              <Input
                id="domain-input"
                type="text"
                inputMode="url"
                autoCapitalize="none"
                autoCorrect="off"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder="shop.yourbrand.pk"
                className="h-11 font-mono md:h-9"
              />
              <p className="mt-1 text-xs text-muted-foreground">Only the address you own, for example shop.yourbrand.pk. You add the records where you bought it.</p>
            </div>
            <Button className="h-11 md:h-9" onClick={connect} disabled={busy !== null || !domain.trim()}>
              {busy === "connect" ? "Saving…" : hasDomain ? "Change domain" : "Connect domain"}
            </Button>
          </div>
        </SectionCard>
      )}

    </div>
  );
}
