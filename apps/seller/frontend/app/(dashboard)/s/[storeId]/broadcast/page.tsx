"use client";

import { useState } from "react";
import { Loader2, MessageCircle } from "lucide-react";
import type { BroadcastList, BroadcastPreview, BroadcastRow, CustomerList, CustomerRow } from "@markaz/contracts";
import { whatsappLink } from "@markaz/notifications/whatsapp";
import { FormAlert } from "@/components/auth/AccountCard";
import { PageHeader } from "@/components/dashboard/shared/PageHeader";
import { SectionCard } from "@/components/dashboard/shared/SectionCard";
import { TableSkeleton } from "@/components/dashboard/shared/TableSkeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useActiveStoreId } from "@/lib/dashboard-context";
import { formatDateTime } from "@/lib/format";
import { useStoreQuery } from "@/lib/hooks/use-dashboard-fetch";
import { useStoreFetch } from "@/lib/hooks/use-store-fetch";

const SUBJECT_MAX = 120;
const MESSAGE_MAX = 2000;
const PAGE = 20;

type Notice = { tone: "error" | "success"; text: string } | null;

async function problemOf(res: Response, fallback: string): Promise<string> {
  const data = (await res.json().catch(() => null)) as { error?: unknown } | null;
  return typeof data?.error === "string" ? data.error : fallback;
}

/**
 * Sprint 4 EP-07.US04 (D-092): broadcast to customers. Email: write it, preview how many customers would get it, confirm, and
 * the emails are queued (the platform sends them in batches). WhatsApp: no API, so a list of wa.me links with the message
 * filled in that the seller opens one by one by hand. Everything goes through the BFF proxy; nothing is sent from the browser.
 */
export default function DashboardBroadcastPage() {
  const storeId = useActiveStoreId();
  const storeFetch = useStoreFetch();
  const base = `/api/proxy/stores/${encodeURIComponent(storeId)}`;

  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState<BroadcastPreview | null>(null);
  const [busy, setBusy] = useState<"preview" | "send" | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  // The first page of each list is read through the cache (no refresh on tab focus: the page holds a form). "Show more" asks for the next page once, by hand.
  const firstHistory = useStoreQuery<BroadcastList>("broadcast", `${base}/broadcast?page=1&limit=${PAGE}`);
  const [moreHistory, setMoreHistory] = useState<{ docs: BroadcastRow[]; page: number; totalPages: number } | null>(null);
  const [moreHistoryError, setMoreHistoryError] = useState<string | null>(null);
  const history = [...(firstHistory.data?.docs ?? []), ...(moreHistory?.docs ?? [])];
  const historyPage = moreHistory?.page ?? firstHistory.data?.page ?? 1;
  const historyPages = moreHistory?.totalPages ?? firstHistory.data?.totalPages ?? 1;
  const historyError = moreHistoryError ?? firstHistory.error;

  const firstCustomers = useStoreQuery<CustomerList>("customers", `${base}/customers?page=1&limit=${PAGE}&phone=1`);
  const [moreCustomers, setMoreCustomers] = useState<{ docs: CustomerRow[]; page: number; totalPages: number } | null>(null);
  const [customersBusy, setCustomersBusy] = useState(false);
  const [moreCustomersError, setMoreCustomersError] = useState<string | null>(null);
  const customers = [...(firstCustomers.data?.docs ?? []), ...(moreCustomers?.docs ?? [])];
  const customerPage = moreCustomers?.page ?? firstCustomers.data?.page ?? 1;
  const customerPages = moreCustomers?.totalPages ?? firstCustomers.data?.totalPages ?? 1;
  const customersError = moreCustomersError ?? firstCustomers.error;

  async function loadHistory(page: number) {
    if (page <= 1) {
      setMoreHistory(null);
      setMoreHistoryError(null);
      await firstHistory.refetch();
      return;
    }
    setMoreHistoryError(null);
    try {
      const res = await storeFetch(`${base}/broadcast?page=${page}&limit=${PAGE}`, { cache: "no-store" });
      if (!res.ok) {
        setMoreHistoryError(await problemOf(res, "The history could not be loaded."));
        return;
      }
      const data = (await res.json()) as BroadcastList;
      setMoreHistory((current) => ({ docs: [...(current?.docs ?? []), ...data.docs], page: data.page, totalPages: data.totalPages }));
    } catch {
      setMoreHistoryError("Could not reach the server. Please try again.");
    }
  }

  async function loadCustomers(page: number) {
    setCustomersBusy(true);
    setMoreCustomersError(null);
    try {
      const res = await storeFetch(`${base}/customers?page=${page}&limit=${PAGE}&phone=1`, { cache: "no-store" });
      if (!res.ok) {
        setMoreCustomersError(await problemOf(res, "The customers could not be loaded."));
        return;
      }
      const data = (await res.json()) as CustomerList;
      setMoreCustomers((current) => ({ docs: [...(current?.docs ?? []), ...data.docs], page: data.page, totalPages: data.totalPages }));
    } catch {
      setMoreCustomersError("Could not reach the server. Please try again.");
    } finally {
      setCustomersBusy(false);
    }
  }

  const text = { subject: subject.trim(), message: message.trim() };
  const ready = text.subject !== "" && text.message !== "";

  function edit(setter: (value: string) => void, value: string) {
    setter(value);
    // A confirmed count belongs to the text it was previewed for.
    setPreview(null);
    setNotice(null);
  }

  async function runPreview() {
    setBusy("preview");
    setNotice(null);
    try {
      const res = await storeFetch(`${base}/broadcast/preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(text),
      });
      if (!res.ok) {
        setNotice({ tone: "error", text: await problemOf(res, "The preview could not be made.") });
        return;
      }
      setPreview((await res.json()) as BroadcastPreview);
    } catch {
      setNotice({ tone: "error", text: "Could not reach the server. Please try again." });
    } finally {
      setBusy(null);
    }
  }

  async function send() {
    if (preview === null) return;
    setBusy("send");
    setNotice(null);
    try {
      const res = await storeFetch(`${base}/broadcast`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...text, expectedCount: preview.recipientCount }),
      });
      if (!res.ok) {
        setNotice({ tone: "error", text: await problemOf(res, "The broadcast could not be sent.") });
        if (res.status === 409) setPreview(null);
        return;
      }
      const row = (await res.json()) as BroadcastRow;
      setNotice({ tone: "success", text: `Queued for ${row.recipientCount} customer${row.recipientCount === 1 ? "" : "s"}. The emails go out in batches over the next few minutes.` });
      setSubject("");
      setMessage("");
      setPreview(null);
      void loadHistory(1);
    } catch {
      setNotice({ tone: "error", text: "Could not reach the server. Please try again." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader title="Broadcast" description="Email your customers from here, or open WhatsApp chats one by one and send from your own phone." />

      <SectionCard title="Email broadcast" description="One broadcast per day. Every email has an unsubscribe link, and customers who unsubscribed are skipped.">
        <div className="flex flex-col gap-4">
          <div className="grid gap-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <Label htmlFor="broadcast-subject">Subject</Label>
              <span className={"text-xs " + (subject.length > SUBJECT_MAX ? "font-medium text-destructive" : "text-muted-foreground")}>
                {subject.length}/{SUBJECT_MAX}
              </span>
            </div>
            <Input id="broadcast-subject" className="h-11" value={subject} maxLength={SUBJECT_MAX} onChange={(event) => edit(setSubject, event.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <Label htmlFor="broadcast-message">Message</Label>
              <span className={"text-xs " + (message.length > MESSAGE_MAX ? "font-medium text-destructive" : "text-muted-foreground")}>
                {message.length}/{MESSAGE_MAX}
              </span>
            </div>
            <Textarea id="broadcast-message" rows={6} value={message} maxLength={MESSAGE_MAX} onChange={(event) => edit(setMessage, event.target.value)} placeholder="Plain text only." />
          </div>

          {notice ? <FormAlert tone={notice.tone}>{notice.text}</FormAlert> : null}

          {preview === null ? (
            <Button className="min-h-11 w-full sm:w-auto sm:self-start" onClick={() => void runPreview()} disabled={!ready || busy !== null} aria-busy={busy === "preview"}>
              {busy === "preview" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
              Preview recipients
            </Button>
          ) : (
            <div className="flex flex-col gap-3 rounded-xl border border-border bg-muted/30 p-4">
              {preview.tooLarge ? (
                <FormAlert tone="error">More than {preview.cap} customers would receive this, which is the most one broadcast can reach. It cannot be sent.</FormAlert>
              ) : preview.recipientCount === 0 ? (
                <FormAlert tone="info">No customer with an email address can receive this yet.</FormAlert>
              ) : (
                <>
                  <p className="text-sm">
                    This will email <span className="font-semibold">{preview.recipientCount}</span> customer{preview.recipientCount === 1 ? "" : "s"}. You cannot send another broadcast today.
                  </p>
                  <p className="whitespace-pre-wrap rounded-lg border bg-background p-3 text-sm text-muted-foreground">
                    <span className="block font-medium text-foreground">{text.subject}</span>
                    {text.message}
                  </p>
                </>
              )}
              <div className="flex flex-col gap-2 sm:flex-row">
                {!preview.tooLarge && preview.recipientCount > 0 ? (
                  <Button className="min-h-11 w-full sm:w-auto" onClick={() => void send()} disabled={busy !== null} aria-busy={busy === "send"}>
                    {busy === "send" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
                    Confirm and send to {preview.recipientCount}
                  </Button>
                ) : null}
                <Button variant="outline" className="min-h-11 w-full sm:w-auto" onClick={() => setPreview(null)} disabled={busy !== null}>
                  Back to editing
                </Button>
              </div>
            </div>
          )}
        </div>
      </SectionCard>

      <SectionCard title="Past broadcasts" description="Counts are read from the emails of each broadcast and update as they are sent.">
        {historyError ? <FormAlert tone="error">{historyError}</FormAlert> : null}
        {firstHistory.loading ? <TableSkeleton rows={2} withToolbar={false} label="Loading past broadcasts" /> : null}
        {history.length === 0 && !historyError && !firstHistory.loading ? <p className="text-sm text-muted-foreground">No broadcast yet.</p> : null}
        <ul className="flex flex-col divide-y">
          {history.map((row) => (
            <li key={row.id} className="flex flex-col gap-1 py-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-medium">{row.subject}</p>
                <p className="text-xs text-muted-foreground">{formatDateTime(row.createdAt)}</p>
              </div>
              <p className="text-sm text-muted-foreground">
                {row.recipientCount} recipient{row.recipientCount === 1 ? "" : "s"}: {row.counts.sent} sent, {row.counts.queued} queued, {row.counts.failed} failed, {row.counts.skipped} skipped
              </p>
            </li>
          ))}
        </ul>
        {historyPage < historyPages ? (
          <Button variant="outline" className="mt-3 min-h-11 w-full sm:w-auto" onClick={() => void loadHistory(historyPage + 1)}>
            Show older
          </Button>
        ) : null}
      </SectionCard>

      <SectionCard title="WhatsApp, one by one" description="You send each WhatsApp message yourself. Each button opens a chat on your phone or computer with the message above typed in; you press send there.">
        {customersError ? <FormAlert tone="error">{customersError}</FormAlert> : null}
        {firstCustomers.loading ? <TableSkeleton rows={3} withToolbar={false} label="Loading customers" /> : null}
        {customers.length === 0 && !customersBusy && !customersError && !firstCustomers.loading ? <p className="rounded-xl bg-muted/40 p-4 text-sm text-muted-foreground">No customer with a phone number yet. Customers appear after their first order.</p> : null}
        <ul className="flex flex-col divide-y">
          {customers.map((customer) => {
            const link = message.trim() === "" ? null : whatsappLink(customer.whatsapp ?? customer.phone, message);
            return (
              <li key={customer.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">{customer.name ?? "Customer"}</p>
                  <p className="truncate text-sm text-muted-foreground">
                    {customer.whatsapp ?? customer.phone}, {customer.orderCount} order{customer.orderCount === 1 ? "" : "s"}
                  </p>
                </div>
                {link !== null ? (
                  <a
                    href={link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-border bg-background px-4 text-sm font-medium hover:bg-muted sm:w-auto md:min-h-9"
                  >
                    <MessageCircle className="size-4" aria-hidden="true" />
                    Open WhatsApp
                  </a>
                ) : (
                  <span className="text-xs text-muted-foreground">{message.trim() === "" ? "Write a message first" : "Not a mobile number"}</span>
                )}
              </li>
            );
          })}
        </ul>
        {customerPage < customerPages ? (
          <Button variant="outline" className="mt-3 min-h-11 w-full sm:w-auto" onClick={() => void loadCustomers(customerPage + 1)} disabled={customersBusy}>
            {customersBusy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
            Show more customers
          </Button>
        ) : null}
      </SectionCard>
    </div>
  );
}
