"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Ban, Loader2, MessageCircle, ShoppingBag, UserX } from "lucide-react";
import type { CustomerDetail, CustomerNoteResult } from "@markaz/contracts";
import { whatsappLink } from "@markaz/notifications/whatsapp";
import { FormAlert } from "@/components/auth/AccountCard";
import { BackLink } from "@/components/dashboard/shared/BackLink";
import { ConfirmDialog } from "@/components/dashboard/shared/ConfirmDialog";
import { DetailLayout } from "@/components/dashboard/shared/DetailLayout";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { ErrorState } from "@/components/dashboard/shared/ErrorState";
import { KeyValueList } from "@/components/dashboard/shared/KeyValueList";
import { PageHeader } from "@/components/dashboard/shared/PageHeader";
import { SectionCard } from "@/components/dashboard/shared/SectionCard";
import { ORDER_STATUS_LABEL, PAYMENT_METHOD_LABEL, StatusBadge } from "@/components/dashboard/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useActiveStoreId } from "@/lib/dashboard-context";
import { NOTE_MAX, displayName, displayPhone, noteProblem, parseTags, type AddressEntryView } from "@/lib/customer-view";
import { formatDate, formatRs } from "@/lib/format";
import { useStoreFetch } from "@/lib/hooks/use-store-fetch";
import { BLOCK_REASON_MAX } from "@/lib/fraud-view";
import { storeHref } from "@/lib/store-routes";

const dateOf = (iso: string | null): string => (iso === null ? "-" : formatDate(iso));

async function problemOf(res: Response, fallback: string): Promise<string> {
  const data = (await res.json().catch(() => null)) as { error?: unknown } | null;
  return typeof data?.error === "string" ? data.error : fallback;
}

/** The route param as the customer key. Next may hand it over still percent-encoded (an @ or a +). */
function decodeKey(raw: string): string {
  if (!raw.includes("%")) return raw;
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

type Notice = { tone: "error" | "success"; text: string } | null;

/**
 * Sprint 5 EP-10.US02 (D-107): one customer. Statistics, the seller's private note and tags (never shown to the customer), the
 * customer's orders newest first, their delivery addresses and a WhatsApp link (wa.me, the seller sends from their own phone).
 * 375 px first: one column, no sideways scroll.
 */
export default function DashboardCustomerPage() {
  const storeId = useActiveStoreId();
  const params = useParams<{ key: string }>();
  const key = decodeKey(String(params.key ?? ""));
  const storeFetch = useStoreFetch();
  const url = `/api/proxy/stores/${encodeURIComponent(storeId)}/customers/${encodeURIComponent(key)}`;

  const [detail, setDetail] = useState<CustomerDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const [note, setNote] = useState("");
  const [tagsText, setTagsText] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await storeFetch(url, { cache: "no-store" });
      // 404: no such customer in this store. 400: the key in the address is not a customer key at all (a cut-off link). Both mean "not found".
      if (res.status === 404 || res.status === 400) {
        setNotFound(true);
        return;
      }
      if (!res.ok) {
        setError(await problemOf(res, "The customer could not be loaded."));
        return;
      }
      const data = (await res.json()) as CustomerDetail;
      setDetail(data);
      setNote(data.note);
      setTagsText(data.tags.join(", "));
    } catch {
      setError("Could not reach the server. Please try again.");
    }
  }, [storeFetch, url]);

  useEffect(() => {
    void load();
  }, [load]);

  const listHref = storeHref(storeId, "/customers");

  if (notFound) {
    return (
      <div className="flex min-w-0 flex-col gap-6">
        <BackLink href={listHref}>All customers</BackLink>
        <PageHeader title="Customer not found" />
        <EmptyState
          headingLevel={2}
          icon={<UserX className="size-7" strokeWidth={1.5} aria-hidden="true" />}
          title="No customer at this address"
          description="This customer is not in your store. They may have no orders here, or the link is incomplete."
          action={
            <Button variant="outline" className="min-h-11 md:min-h-9" render={<Link href={listHref} />}>
              Back to customers
            </Button>
          }
        />
      </div>
    );
  }
  if (detail === null) {
    return (
      <div className="flex min-w-0 flex-col gap-6">
        <BackLink href={listHref}>All customers</BackLink>
        {error ? <PageHeader title="Customer" /> : null}
        {error ? <ErrorState headingLevel={2} message={error} onRetry={() => void load()} /> : <DetailSkeleton />}
      </div>
    );
  }

  const tags = parseTags(tagsText);
  const problem = noteProblem(note, tags);
  const dirty = note.trim() !== detail.note || tags.join("\n") !== detail.tags.join("\n");
  const wa = whatsappLink(detail.whatsapp ?? detail.phone, "");

  async function saveNote() {
    if (problem !== null) {
      setNotice({ tone: "error", text: problem });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const res = await storeFetch(`${url}/note`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: note.trim(), tags }),
      });
      if (!res.ok) {
        setNotice({ tone: "error", text: await problemOf(res, "The note could not be saved.") });
        return;
      }
      const saved = (await res.json()) as CustomerNoteResult;
      setDetail((current) => (current === null ? current : { ...current, note: saved.note, tags: saved.tags, noteUpdatedAt: saved.updatedAt }));
      setNote(saved.note);
      setTagsText(saved.tags.join(", "));
      setNotice({ tone: "success", text: "Saved." });
    } catch {
      setNotice({ tone: "error", text: "Could not reach the server. Please try again." });
    } finally {
      setSaving(false);
    }
  }

  const stats = detail.stats;
  const statItems: ReadonlyArray<[string, string]> = [
    ["Orders", String(stats.orderCount)],
    ["Delivered", String(stats.deliveredCount)],
    ["Cancelled", String(stats.cancelledCount)],
    ["Total spent", formatRs(stats.totalSpent)],
    ["Average order", formatRs(stats.averageOrderValue)],
    ["Returns", String(stats.returnsCount)],
    ["First order", dateOf(stats.firstOrderAt)],
    ["Last order", dateOf(stats.lastOrderAt)],
  ];

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <BackLink href={listHref}>All customers</BackLink>

      <PageHeader title={displayName(detail.name, detail.phone, detail.email)} description={[displayPhone(detail.phone), detail.email].filter(Boolean).join(", ") || undefined}>
        {wa !== null ? (
          <a
            href={wa}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 sm:w-auto md:min-h-9"
          >
            <MessageCircle className="size-4" aria-hidden="true" />
            WhatsApp
          </a>
        ) : null}
      </PageHeader>

      {detail.unsubscribed ? <FormAlert tone="info">This customer unsubscribed from your email broadcasts.</FormAlert> : null}

      <DetailLayout
        main={
          <>
              <SectionCard title="Summary" description="Delivered orders count towards the total spent: the items after the discount, without delivery.">
                <KeyValueList className="sm:grid-cols-4" items={statItems.map(([label, value]) => ({ label, value }))} />
              </SectionCard>
              <SectionCard title="Orders" description={stats.orderCount > detail.orders.length ? `The newest ${detail.orders.length} of ${stats.orderCount}.` : undefined}>
                {detail.orders.length === 0 ? <EmptyState className="py-8" icon={<ShoppingBag className="size-7" strokeWidth={1.5} aria-hidden="true" />} title="No orders" /> : null}
                <ul className="flex flex-col divide-y">
                  {detail.orders.map((order) => (
                    <li key={order.id}>
                      <Link href={storeHref(storeId, `/orders/${encodeURIComponent(order.id)}`)} className="-mx-2 flex min-h-11 min-w-0 flex-col gap-1 rounded-lg px-2 py-3 transition-colors hover:bg-muted/40">
                        <span className="flex min-w-0 items-baseline justify-between gap-3">
                          <span className="min-w-0 truncate font-medium">{order.orderId}</span>
                          <span className="shrink-0 font-medium tabular-nums">{formatRs(order.total)}</span>
                        </span>
                        <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                          <span>{dateOf(order.createdAt)}</span>
                          <StatusBadge status={order.status} label={ORDER_STATUS_LABEL[order.status] ?? order.status} />
                          <span>{order.paymentMethod ? PAYMENT_METHOD_LABEL[order.paymentMethod] ?? order.paymentMethod : "Payment not set"}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </SectionCard>
              <AddressBook storeId={storeId} customerKey={key} fallback={detail.addresses} />
          </>
        }
        aside={
          <>
              <SectionCard title="Private note and tags" description="Only you see this. It is never shown to the customer.">
                <div className="flex flex-col gap-4">
                  <div className="grid gap-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <Label htmlFor="customer-note">Note</Label>
                      <span className={"text-xs " + (note.length > NOTE_MAX ? "font-medium text-destructive" : "text-muted-foreground")}>
                        {note.length}/{NOTE_MAX}
                      </span>
                    </div>
                    <Textarea id="customer-note" rows={4} value={note} maxLength={NOTE_MAX} onChange={(event) => setNote(event.target.value)} placeholder="For example: prefers a call after 6 pm." />
                  </div>
                  <div className="grid gap-1.5">
                    <Label htmlFor="customer-tags">Tags</Label>
                    <Input id="customer-tags" className="h-11" value={tagsText} onChange={(event) => setTagsText(event.target.value)} placeholder="VIP, wholesale" autoComplete="off" />
                    <p className="text-xs text-muted-foreground">Separate with commas. Up to 5 tags of 20 characters.</p>
                  </div>
                  {notice ? <FormAlert tone={notice.tone}>{notice.text}</FormAlert> : null}
                  {problem !== null && dirty ? <p className="text-sm text-destructive">{problem}</p> : null}
                  <Button className="min-h-11 w-full sm:w-auto sm:self-start" onClick={() => void saveNote()} disabled={!dirty || saving || problem !== null} aria-busy={saving}>
                    {saving ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
                    Save note
                  </Button>
                </div>
              </SectionCard>
            <BlockCustomer storeId={storeId} phone={detail.phone} email={detail.email} />
          </>
        }
      />
    </div>
  );
}

/** The shape of the page while the customer loads: header, figures, a list and a side panel, so nothing jumps when it arrives. */
function DetailSkeleton() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-6">
      <span className="sr-only">Loading customer…</span>
      <Skeleton className="h-9 w-64 max-w-full rounded-lg" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-6">
          <Skeleton className="h-40 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    </div>
  );
}

/**
 * Sprint 5 EP-10.US03.T02: the customer's address book, newest first, with how many orders used each address and when it was last used.
 * Seller side only: nothing is filled in for the customer at checkout. If the book cannot be read, the plain list from the detail shows.
 */
function AddressBook({ storeId, customerKey, fallback }: { storeId: string; customerKey: string; fallback: ReadonlyArray<{ address: string; city: string | null }> }) {
  const storeFetch = useStoreFetch();
  const [entries, setEntries] = useState<AddressEntryView[] | null>(null);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await storeFetch(`/api/proxy/stores/${encodeURIComponent(storeId)}/customers/${encodeURIComponent(customerKey)}/addresses`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { addresses?: AddressEntryView[] };
        if (!cancelled && Array.isArray(data.addresses)) setEntries(data.addresses);
      } catch {
        // The plain list below stays.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [storeFetch, storeId, customerKey]);

  const rows: AddressEntryView[] = entries ?? fallback.map((entry) => ({ address: entry.address, city: entry.city, orderCount: 0, lastUsedAt: "" }));
  return (
    <SectionCard title="Address book" description="Where this customer's orders were sent. Nothing is filled in for them at checkout.">
      {rows.length === 0 ? <p className="text-sm text-muted-foreground">No address saved on these orders.</p> : null}
      <ul className="flex flex-col gap-2">
        {rows.map((entry) => (
          <li key={entry.address + "|" + (entry.city ?? "")} className="flex min-w-0 flex-col gap-1 rounded-xl bg-muted/40 p-3 text-sm">
            <span className="break-words">
              {entry.address}
              {entry.city ? <span className="text-muted-foreground">, {entry.city}</span> : null}
            </span>
            {entry.orderCount > 0 ? (
              <span className="text-xs text-muted-foreground">
                {entry.orderCount} {entry.orderCount === 1 ? "order" : "orders"} · last used {dateOf(entry.lastUsedAt)}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}

/**
 * Sprint 5 EP-11.US02.T03: "Block this customer" with a confirmation. It adds the customer's phone (and email, when they have one) to the
 * blocklist. A blocked shopper gets a neutral message at checkout and no order is placed. The seller can undo it on the Blocklist page.
 */
function BlockCustomer({ storeId, phone, email }: { storeId: string; phone: string | null; email: string | null }) {
  const storeFetch = useStoreFetch();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const contacts = [phone === null ? null : { kind: "phone", value: phone }, email === null ? null : { kind: "email", value: email }].filter(
    (entry): entry is { kind: string; value: string } => entry !== null,
  );
  if (contacts.length === 0) return null;
  const who = contacts.map((contact) => (contact.kind === "phone" ? displayPhone(contact.value) : contact.value)).join(" and ");
  const reasonProblem = reason.length > BLOCK_REASON_MAX ? `The reason can be at most ${BLOCK_REASON_MAX} characters.` : /[<>]/.test(reason) ? "The reason cannot contain < or >." : null;

  async function block() {
    if (reasonProblem !== null) return;
    setBusy(true);
    setNotice(null);
    let added = 0;
    let failed: string | null = null;
    for (const contact of contacts) {
      try {
        const res = await storeFetch(`/api/proxy/stores/${encodeURIComponent(storeId)}/blocklist`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind: contact.kind, value: contact.value, ...(reason.trim() === "" ? {} : { reason: reason.trim() }) }),
        });
        // 409: already on the list, which is what the seller wanted.
        if (res.ok || res.status === 409) added += 1;
        else failed = await problemOf(res, "The customer could not be blocked.");
      } catch {
        failed = "Could not reach the server. Please try again.";
      }
    }
    setBusy(false);
    setOpen(false);
    setReason("");
    setNotice(
      failed === null
        ? { tone: "success", text: "Blocked. New orders from this phone or email are refused at checkout." }
        : { tone: "error", text: added > 0 ? "Only part of it was blocked. " + failed : failed },
    );
  }

  return (
    <SectionCard title="Block this customer" description="Stops new orders from this customer's phone and email. Their earlier orders stay as they are.">
      <div className="flex flex-col gap-3">
        {notice ? <FormAlert tone={notice.tone}>{notice.text}</FormAlert> : null}
        <Button variant="destructive" className="min-h-11 w-full sm:w-auto sm:self-start md:min-h-9" onClick={() => setOpen(true)}>
          <Ban className="size-4" aria-hidden="true" />
          Block this customer
        </Button>
      </div>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={`Block ${who}?`}
        description={
          <>
            New orders from {who} will be refused at checkout. The customer is only told to contact the store. You can remove the block on the Blocklist page.
          </>
        }
        confirmLabel="Block customer"
        busyLabel="Blocking…"
        cancelLabel="Keep customer"
        busy={busy}
        destructive
        confirmDisabled={reasonProblem !== null}
        onConfirm={() => void block()}
      >
        <div className="grid gap-1.5">
          <Label htmlFor="block-reason">Reason (optional, only you see it)</Label>
          <Input id="block-reason" className="h-11" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={BLOCK_REASON_MAX + 20} autoComplete="off" disabled={busy} />
          {reasonProblem ? <p className="text-sm text-destructive">{reasonProblem}</p> : null}
        </div>
      </ConfirmDialog>
    </SectionCard>
  );
}
