"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { PageHeader } from "@/components/dashboard/shared/PageHeader";
import { StatusBadge } from "@/components/dashboard/shared/StatusBadge";
import { ClientPager } from "@/components/dashboard/shared/ClientPager";
import { ConfirmDialog } from "@/components/dashboard/shared/ConfirmDialog";
import { FilterChips } from "@/components/dashboard/shared/FilterChips";
import { TableSkeleton } from "@/components/dashboard/shared/TableSkeleton";
import { Timeline } from "@/components/dashboard/shared/Timeline";
import { ErrorState } from "@/components/dashboard/shared/ErrorState";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { useStoreFetch } from "@/lib/hooks/use-store-fetch";
import { useStoreQuery } from "@/lib/hooks/use-dashboard-fetch";
import { formatDateTime } from "@/lib/format";
import { ChevronDown, Inbox, MessageCircle } from "lucide-react";
import {
  CONTACT_STATUS_LIST,
  SUPPORT_LIMITS,
  closeContactMessage,
  contactStatusLabel,
  fetchContactMessage,
  contactListUrl,
  isContactMessage,
  readList,
  markContactRead,
  replyProblem,
  replyToContact,
  type ContactMessage,
  type SupportList,
} from "@/lib/support";

/**
 * Sprint 7 (S7-B4): the store's contact inbox. Messages shoppers sent through the store's contact form, newest first. Opening a new message marks it read.
 * A reply goes by email when the shopper gave one; otherwise it opens a WhatsApp chat with the reply typed in. Every write carries the message's version
 * (revision): if it changed elsewhere the screen asks to reload instead of overwriting. Text is shown as text, never as markup. One column from 375 px up.
 */
export default function InboxPage() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);

  // A plain list: read again when the tab gets the focus (a reply being typed lives in the open message, not here).
  const query = useStoreQuery<unknown>("inbox", contactListUrl(status, page), { refreshOnFocus: true });
  const list: SupportList<ContactMessage> | null = query.data === null ? null : readList(query.data, isContactMessage);
  const error = query.error ?? (query.data !== null && list === null ? "Could not load your inbox." : null);
  const load = () => query.refetch();

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader title="Inbox" description="Messages from your store's contact form. Answer by email, or on WhatsApp when the shopper left only a phone number." />

      <FilterChips
        label="Filter by status"
        items={["", ...CONTACT_STATUS_LIST].map((value) => ({ value, label: value === "" ? "All" : contactStatusLabel(value) }))}
        isSelected={(value) => value === status}
        onSelect={(value) => {
          setStatus(value);
          setPage(1);
          setOpenId(null);
        }}
      />

      {error ? (
        <ErrorState headingLevel={2} message={error} onRetry={() => void load()} />
      ) : list === null ? (
        <TableSkeleton label="Loading messages" withToolbar={false} rows={4} />
      ) : list.docs.length === 0 ? (
        <EmptyState
          headingLevel={2}
          icon={<Inbox className="size-7" strokeWidth={1.5} aria-hidden="true" />}
          title={status === "" ? "No messages yet" : "No messages here"}
          description={status === "" ? "When a shopper writes through your store's contact form, the message appears here." : "No message has this status. Choose All to see every message."}
        />
      ) : (
        <ul className="flex flex-col gap-3" aria-label="Messages">
          {list.docs.map((item) => (
            <li key={item.id} className={"overflow-hidden rounded-2xl border bg-card " + (item.status === "new" ? "border-primary/40" : "border-border")}>
              <button
                type="button"
                className="flex min-h-11 w-full items-start gap-3 p-4 text-left transition-colors hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                aria-expanded={openId === item.id}
                onClick={() => setOpenId(openId === item.id ? null : item.id)}
              >
                <span className="min-w-0 flex-1">
                  <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                    <span className={"min-w-0 [overflow-wrap:anywhere] " + (item.status === "new" ? "font-semibold" : "font-medium")}>{item.name}</span>
                    <StatusBadge status={item.status} label={contactStatusLabel(item.status)} />
                  </span>
                  <span className="block text-xs text-muted-foreground [overflow-wrap:anywhere]">
                    {item.email || item.phone || "No contact given"}
                    {item.createdAt ? `, ${formatDateTime(item.createdAt)}` : ""}
                  </span>
                  <span className="mt-1 line-clamp-2 block text-sm text-muted-foreground [overflow-wrap:anywhere]">{item.message}</span>
                </span>
                <ChevronDown className={"mt-1 size-4 shrink-0 text-muted-foreground transition-transform " + (openId === item.id ? "rotate-180" : "")} aria-hidden="true" />
              </button>
              {openId === item.id ? (
                <MessageDetail
                  id={item.id}
                  onChanged={() => {
                    void load();
                  }}
                />
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {list ? <ClientPager page={list.page} totalPages={list.totalPages} onPage={setPage} /> : null}
    </div>
  );
}

function MessageDetail({ id, onChanged }: { id: string; onChanged: () => void }) {
  const storeFetch = useStoreFetch();
  const [message, setMessage] = useState<ContactMessage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [waLink, setWaLink] = useState<string | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);

  const load = useCallback(async () => {
    const result = await fetchContactMessage(storeFetch, id);
    if (!result.ok) return setError(result.failure.message);
    setError(null);
    if (result.value.status === "new") {
      // Opening a new message marks it read. A conflict or failure here is harmless: the message simply stays new.
      const marked = await markContactRead(storeFetch, id, result.value.revision);
      setMessage(marked.ok ? marked.value : result.value);
      if (marked.ok) onChanged();
    } else {
      setMessage(result.value);
    }
  }, [storeFetch, id, onChanged]);

  useEffect(() => {
    void load();
    // load once per opened message
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!message) return;
    const why = replyProblem(text);
    if (why !== null) return setProblem(why);
    setBusy(true);
    setProblem(null);
    const result = await replyToContact(storeFetch, message.id, message.revision, text);
    setBusy(false);
    if (!result.ok) {
      setProblem(result.failure.revisionConflict ? "This message was changed somewhere else. It has been reloaded: read it again, then answer." : result.failure.message);
      if (result.failure.revisionConflict) void load();
      return;
    }
    setMessage(result.value.message);
    setText("");
    setWaLink(result.value.whatsappLink);
    toast.success(result.value.channel === "whatsapp" ? "Reply saved. Open WhatsApp to send it." : "Reply sent by email.");
    onChanged();
  }

  async function close() {
    if (!message) return;
    setBusy(true);
    const result = await closeContactMessage(storeFetch, message.id, message.revision);
    setBusy(false);
    setConfirmClose(false);
    if (!result.ok) return setProblem(result.failure.message);
    setMessage(result.value);
    onChanged();
  }

  if (error) return <div className="border-t p-4"><ErrorState headingLevel={2} message={error} onRetry={() => void load()} /></div>;
  if (!message) return <div className="border-t p-4"><TableSkeleton label="Loading the message" withToolbar={false} rows={2} /></div>;
  const closed = message.status === "closed";
  return (
    <div className="flex flex-col gap-4 border-t p-4 text-sm" data-slot="message-detail">
      <Timeline
        label="Conversation"
        entries={[
          { id: "message", title: message.name, when: message.createdAt ? formatDateTime(message.createdAt) : null, side: "other" as const, children: <p className="whitespace-pre-wrap">{message.message}</p> },
          ...message.replies.map((reply, index) => ({
            id: `reply-${index}`,
            title: `You, by ${reply.channel === "whatsapp" ? "WhatsApp" : "email"}`,
            when: reply.at ? formatDateTime(reply.at) : null,
            side: "self" as const,
            children: <p className="whitespace-pre-wrap">{reply.text}</p>,
          })),
        ]}
      />
      <p className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
        {message.email ? `Email: ${message.email}` : "No email given"}
        {message.phone ? `. Phone: ${message.phone}` : ""}
      </p>

      {closed ? (
        <p className="text-muted-foreground">This message is closed.</p>
      ) : (
        <form onSubmit={send} className="flex flex-col gap-2" noValidate>
          <label htmlFor={`reply-${message.id}`} className="text-sm font-medium">
            {message.email ? "Reply by email" : "Write a reply to send on WhatsApp"}
          </label>
          <Textarea id={`reply-${message.id}`} rows={4} value={text} maxLength={SUPPORT_LIMITS.reply.max} disabled={busy} onChange={(event) => setText(event.target.value)} />
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="submit" className="min-h-11 md:min-h-9" disabled={busy}>
              {busy ? "Sending..." : message.email ? "Send reply by email" : "Save reply for WhatsApp"}
            </Button>
            <Button type="button" variant="outline" className="min-h-11 md:min-h-9" disabled={busy} onClick={() => setConfirmClose(true)}>
              Close message
            </Button>
          </div>
        </form>
      )}

      {problem !== null ? (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      ) : null}

      {waLink ? (
        <Button variant="outline" className="min-h-11 w-full sm:w-auto sm:self-start md:min-h-9" render={<a href={waLink} target="_blank" rel="noopener noreferrer" />}>
          <MessageCircle aria-hidden="true" /> Open WhatsApp to send
        </Button>
      ) : message.waLink && !closed ? (
        <Button variant="outline" className="min-h-11 w-full sm:w-auto sm:self-start md:min-h-9" render={<a href={message.waLink} target="_blank" rel="noopener noreferrer" />}>
          <MessageCircle aria-hidden="true" /> Open WhatsApp chat
        </Button>
      ) : null}
      <ConfirmDialog
        open={confirmClose}
        onOpenChange={setConfirmClose}
        title={`Close the message from ${message.name}?`}
        description="A closed message cannot be answered from here any more. It stays in the Closed list."
        confirmLabel="Close message"
        busyLabel="Closing…"
        cancelLabel="Keep it open"
        busy={busy}
        onConfirm={() => void close()}
      />
    </div>
  );
}
