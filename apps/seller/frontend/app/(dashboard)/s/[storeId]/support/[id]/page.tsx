"use client";

import { use, useCallback, useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { BackLink } from "@/components/dashboard/shared/BackLink";
import { ConfirmDialog } from "@/components/dashboard/shared/ConfirmDialog";
import { DetailLayout } from "@/components/dashboard/shared/DetailLayout";
import { ErrorState } from "@/components/dashboard/shared/ErrorState";
import { KeyValueList } from "@/components/dashboard/shared/KeyValueList";
import { PageHeader } from "@/components/dashboard/shared/PageHeader";
import { SectionCard } from "@/components/dashboard/shared/SectionCard";
import { StatusBadge } from "@/components/dashboard/shared/StatusBadge";
import { Timeline } from "@/components/dashboard/shared/Timeline";
import { usePlatformName } from "@/components/shared/PlatformName";
import { formatDateTime } from "@/lib/format";
import { useStoreFetch } from "@/lib/hooks/use-store-fetch";
import { useStoreHref } from "@/lib/dashboard-context";
import { SUPPORT_LIMITS, closeTicket, fetchTicket, replyProblem, replyToTicket, ticketStatusLabel, type TicketItem } from "@/lib/support";

/**
 * Sprint 7 (S7-B4): one of the seller's tickets as a thread. Messages are plain text shown as React text, never as markup. A reply or a close carries the
 * ticket's version (revision); when it changed elsewhere (the team answered meanwhile) the thread is reloaded instead of overwritten. Someone else's ticket is a 404.
 * Sprint 15 phase 9: the thread on a timeline (who wrote, when), the reply box under it, the ticket's facts and "Close ticket" in a side panel; closing is
 * confirmed with the ticket's subject. A skeleton while it loads, a way back to the list.
 */
export default function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const storeFetch = useStoreFetch();
  const href = useStoreHref();
  const platformName = usePlatformName();
  const [ticket, setTicket] = useState<TicketItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);

  const load = useCallback(async () => {
    const result = await fetchTicket(storeFetch, id);
    if (result.ok) {
      setTicket(result.value);
      setError(null);
    } else {
      setError(result.status === 404 ? "This ticket was not found." : result.failure.message);
    }
  }, [storeFetch, id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!ticket) return;
    const why = replyProblem(text);
    if (why !== null) return setProblem(why);
    setBusy(true);
    setProblem(null);
    const result = await replyToTicket(storeFetch, ticket.id, ticket.revision, text);
    setBusy(false);
    if (!result.ok) {
      setProblem(result.failure.revisionConflict ? "The team answered while you were writing. The thread was reloaded: read it, then send again." : result.failure.message);
      if (result.failure.revisionConflict) void load();
      return;
    }
    setTicket(result.value);
    setText("");
  }

  async function close() {
    if (!ticket) return;
    setBusy(true);
    setProblem(null);
    const result = await closeTicket(storeFetch, ticket.id, ticket.revision);
    setBusy(false);
    setConfirmClose(false);
    if (!result.ok) {
      setProblem(result.failure.message);
      if (result.failure.revisionConflict) void load();
      return;
    }
    setTicket(result.value);
  }

  const back = <BackLink href={href("/support")}>All tickets</BackLink>;
  if (error)
    return (
      <div className="flex min-w-0 flex-col gap-6">
        {back}
        <PageHeader title="Ticket" />
        <ErrorState headingLevel={2} message={error} onRetry={() => void load()} />
      </div>
    );
  if (!ticket)
    return (
      <div className="flex min-w-0 flex-col gap-6">
        {back}
        <div role="status" aria-busy="true" className="flex flex-col gap-4">
          <span className="sr-only">Loading the ticket…</span>
          <Skeleton className="h-9 w-72 max-w-full rounded-lg" />
          <Skeleton className="h-48 w-full max-w-2xl rounded-2xl" />
        </div>
      </div>
    );
  const closed = ticket.status === "closed";
  const messages = ticket.messages ?? [];
  return (
    <div className="flex min-w-0 flex-col gap-6">
      {back}
      <PageHeader title={ticket.subject} description={ticket.orderRef ? "About order " + ticket.orderRef : undefined}>
        <StatusBadge status={ticket.status} label={ticketStatusLabel(ticket.status)} />
      </PageHeader>

      <DetailLayout
        main={
          <SectionCard title="Conversation">
            <div className="flex flex-col gap-6">
              <div data-slot="ticket-thread">
                <Timeline
                  label="Messages"
                  entries={messages.map((message, index) => ({
                    id: String(index),
                    title: message.from === "admin" ? `${platformName} support` : "You",
                    when: message.at ? formatDateTime(message.at) : null,
                    side: message.from === "admin" ? ("other" as const) : ("self" as const),
                    children: <p className="whitespace-pre-wrap">{message.text}</p>,
                  }))}
                />
              </div>
              {closed ? (
                <p className="rounded-xl bg-muted/40 p-3 text-sm text-muted-foreground">This ticket is closed. Open a new ticket if you need more help.</p>
              ) : (
                <form onSubmit={send} className="flex flex-col gap-2 border-t border-border pt-4" noValidate>
                  <label htmlFor="ticket-reply" className="text-sm font-medium">
                    Your reply
                  </label>
                  <Textarea id="ticket-reply" rows={5} value={text} maxLength={SUPPORT_LIMITS.reply.max} disabled={busy} aria-invalid={problem !== null} onChange={(e) => setText(e.target.value)} />
                  {problem !== null ? (
                    <p role="alert" className="text-sm text-destructive">
                      {problem}
                    </p>
                  ) : null}
                  <Button type="submit" className="min-h-11 w-full sm:w-auto sm:self-start md:min-h-9" disabled={busy} aria-busy={busy}>
                    {busy ? "Sending…" : "Send reply"}
                  </Button>
                </form>
              )}
            </div>
          </SectionCard>
        }
        aside={
          <SectionCard title="Ticket">
            <div className="flex flex-col gap-4">
              <KeyValueList
                layout="rows"
                items={[
                  { label: "Status", value: ticketStatusLabel(ticket.status) },
                  { label: "Messages", value: String(ticket.messageCount) },
                  ...(ticket.lastMessageAt ? [{ label: "Last message", value: formatDateTime(ticket.lastMessageAt) }] : []),
                  ...(ticket.orderRef ? [{ label: "Order", value: ticket.orderRef }] : []),
                ]}
              />
              {!closed ? (
                <Button type="button" variant="outline" className="min-h-11 w-full md:min-h-9" disabled={busy} onClick={() => setConfirmClose(true)}>
                  Close ticket
                </Button>
              ) : null}
            </div>
          </SectionCard>
        }
      />

      <ConfirmDialog
        open={confirmClose}
        onOpenChange={setConfirmClose}
        title={`Close "${ticket.subject}"?`}
        description="Close it when your problem is solved. A closed ticket cannot get new replies; open a new ticket if you need more help."
        confirmLabel="Close ticket"
        busyLabel="Closing…"
        cancelLabel="Keep it open"
        busy={busy}
        onConfirm={() => void close()}
      />
    </div>
  );
}
