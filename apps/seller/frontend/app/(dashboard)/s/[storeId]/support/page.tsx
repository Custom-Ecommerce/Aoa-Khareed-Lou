"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, LifeBuoy, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ClientPager } from "@/components/dashboard/shared/ClientPager";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { ErrorState } from "@/components/dashboard/shared/ErrorState";
import { FilterChips } from "@/components/dashboard/shared/FilterChips";
import { PageHeader } from "@/components/dashboard/shared/PageHeader";
import { StatusBadge } from "@/components/dashboard/shared/StatusBadge";
import { TableSkeleton } from "@/components/dashboard/shared/TableSkeleton";
import { usePlatformName } from "@/components/shared/PlatformName";
import { formatDateTime } from "@/lib/format";
import { useStoreFetch } from "@/lib/hooks/use-store-fetch";
import { useStoreHref } from "@/lib/dashboard-context";
import { TICKET_STATUS_LIST, fetchTickets, ticketStatusLabel, type SupportList, type TicketItem } from "@/lib/support";

/**
 * Sprint 7 (S7-B4): the seller's own support tickets, most recently active first.
 * Sprint 15 phase 9: one primary action (New ticket), the shared filter chips and pager, a skeleton while loading, and each ticket is one 44 px link to its
 * thread, with who wrote last and when. The platform's name is the live one from the brand module.
 */
export default function SupportPage() {
  const storeFetch = useStoreFetch();
  const href = useStoreHref();
  const platformName = usePlatformName();
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [list, setList] = useState<SupportList<TicketItem> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const result = await fetchTickets(storeFetch, status, page);
    if (result.ok) {
      setList(result.value);
      setError(null);
    } else {
      setError(result.failure.message);
    }
  }, [storeFetch, status, page]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader title="Support" description={`Ask the ${platformName} team for help. Answers arrive here and by email.`}>
        <Button className="min-h-11 w-full sm:w-auto md:min-h-9" render={<Link href={href("/support/new")} />}>
          <Plus aria-hidden="true" /> New ticket
        </Button>
      </PageHeader>

      <FilterChips
        label="Filter by status"
        items={["", ...TICKET_STATUS_LIST].map((value) => ({ value, label: value === "" ? "All" : ticketStatusLabel(value) }))}
        isSelected={(value) => value === status}
        onSelect={(value) => {
          setStatus(value);
          setPage(1);
        }}
      />

      {error ? (
        <ErrorState headingLevel={2} message={error} onRetry={() => void load()} />
      ) : list === null ? (
        <TableSkeleton label="Loading tickets" withToolbar={false} rows={3} />
      ) : list.docs.length === 0 ? (
        <EmptyState
          headingLevel={2}
          icon={<LifeBuoy className="size-7" strokeWidth={1.5} aria-hidden="true" />}
          title={status === "" ? "No tickets yet" : "No tickets here"}
          description={status === "" ? "When you need help, open a ticket. The team answers here and by email." : "No ticket has this status."}
          action={
            status === "" ? (
              <Button className="min-h-11 md:min-h-9" render={<Link href={href("/support/new")} />}>
                Open a ticket
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ul className="flex flex-col gap-3" aria-label="Tickets">
          {list.docs.map((ticket) => (
            <li key={ticket.id}>
              <Link
                href={href(`/support/${ticket.id}`)}
                className="flex min-h-11 min-w-0 items-center gap-3 rounded-2xl border border-border bg-card p-4 transition-colors hover:bg-muted/30"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="min-w-0 font-medium [overflow-wrap:anywhere]">{ticket.subject}</span>
                    <StatusBadge status={ticket.status} label={ticketStatusLabel(ticket.status)} />
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {ticket.messageCount} {ticket.messageCount === 1 ? "message" : "messages"}
                    {ticket.lastFrom === "admin" ? ", the team replied last" : ""}
                    {ticket.lastMessageAt ? `, ${formatDateTime(ticket.lastMessageAt)}` : ""}
                    {ticket.orderRef ? `. Order ${ticket.orderRef}` : ""}
                  </span>
                </span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {list ? <ClientPager page={list.page} totalPages={list.totalPages} onPage={setPage} /> : null}
    </div>
  );
}
