"use client";

import { useCallback, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ContactHandledInfo, ContactStatusActions } from "@/components/support/contact-handling";
import { TablePagination } from "@/components/shared/data-table";
import { FilterChips } from "@/components/shared/filter-chips";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api/client";
import { formatDateTime, formatRelative } from "@/lib/format";
import { useAdminFetch } from "@/lib/hooks/use-admin-fetch";
import { CONTACT_STATUSES, CONTACT_STATUS_LABELS, contactTabs, fetchContactMessage, fetchContactMessages, parseSupportState, supportStateToQuery, type ContactRow, type SupportListState, type SupportResult } from "@/lib/support";

function unwrap<T>(result: SupportResult<T>): T {
  if (result.ok) return result.value;
  throw new ApiError(result.failure.status, result.failure.message);
}

/**
 * The Contact page at /contact (Sprint 7, S7-B4): messages sent through the platform's own contact form. The text is plain text and is only ever
 * rendered as a React text child. The visitor is answered by email from the support mailbox, not from here. Sprint 17 (decision 24): a message is open or handled.
 */
export function ContactView() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const state = useMemo(() => parseSupportState(searchParams, CONTACT_STATUSES), [searchParams]);
  const [open, setOpen] = useState<string | null>(null);
  const go = useCallback(
    (next: SupportListState) => {
      const query = supportStateToQuery(next).replace(/(^|&)limit=\d+/, "").replace(/^&/, "");
      router.replace(query === "" ? pathname : pathname + "?" + query);
    },
    [router, pathname],
  );
  const { data, error, loading, refetch } = useAdminFetch(async () => unwrap(await fetchContactMessages(state)), [state.page, state.status], { kind: "inbox", name: "contact", refreshOnFocus: true });

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <div>
        <h1 className="font-heading mb-1 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">Contact messages</h1>
        <p className="text-sm text-muted-foreground">Messages from the website's contact form. They are answered by email from the support mailbox, not from here. A handled message is removed after 90 days; an open one is kept.</p>
      </div>

      <FilterChips
        label="Filter by status"
        items={contactTabs(data?.counts)}
        value={state.status}
        onSelect={(status) => go({ status, page: 1 })}
      />

      {error !== null && (data?.docs.length ?? 0) === 0 ? (
        <Card role="alert" className="flex flex-col items-center gap-3 border-destructive/20 bg-destructive/8 px-6 py-10 text-center">
          <p className="max-w-sm text-sm font-medium text-foreground">{error.message}</p>
          <Button variant="outline" size="sm" onClick={refetch}>
            Try again
          </Button>
        </Card>
      ) : loading && !data ? (
        <div className="flex flex-col gap-3" aria-busy>
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-24 w-full rounded-xl" />
          ))}
        </div>
      ) : (data?.docs.length ?? 0) === 0 ? (
        <Card className="bg-muted/30 px-4 py-12 text-center">
          <p className="font-heading text-lg font-semibold text-foreground">{state.status === "" ? "No messages yet" : "No " + (CONTACT_STATUS_LABELS[state.status] ?? state.status).toLowerCase() + " messages"}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {state.status === "" ? "Messages sent through the website's contact form show here." : "Choose All to see every message."}
          </p>
        </Card>
      ) : (
        <ul className="flex flex-col gap-3" aria-label="Contact messages" data-slot="contact-list">
          {data?.docs.map((message) => (
            <ContactCard key={message.id} message={message} onOpen={() => setOpen(message.id)} onChanged={refetch} />
          ))}
        </ul>
      )}

      {data ? <TablePagination page={data.page} totalPages={data.totalPages} totalDocs={data.totalDocs} noun="message" disabled={loading} onPage={(page) => go({ ...state, page })} /> : null}
      {open !== null ? <ContactDrawer key={open} id={open} onClose={() => setOpen(null)} onChanged={refetch} /> : null}
    </div>
  );
}

/** Sprint 15 phase 9: the card is one button that opens the message (no separate "Open message" button). Below it: who handled it, and the one action. */
function ContactCard({ message, onOpen, onChanged }: { message: ContactRow; onOpen: () => void; onChanged: () => void }) {
  return (
    <li className="flex flex-col rounded-xl border border-border bg-card">
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full flex-col gap-2 rounded-xl p-4 text-left transition-colors hover:bg-muted/30 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none motion-reduce:transition-none"
      >
        <span className="flex w-full flex-wrap items-start justify-between gap-2">
          <span className="min-w-0">
            <span className="block break-words text-sm font-semibold">{message.name}</span>
            <span className="block break-all text-xs text-muted-foreground">{message.email}</span>
          </span>
          <StatusBadge status={message.status} label={CONTACT_STATUS_LABELS[message.status] ?? message.status} />
        </span>
        <span className="line-clamp-2 break-words text-sm">{message.message}</span>
        <span className="text-xs text-muted-foreground">
          {message.createdAt ? (
            <time dateTime={message.createdAt} title={formatDateTime(message.createdAt)}>
              {formatRelative(message.createdAt)}
            </time>
          ) : null}
          <span className="sr-only">. Open the message.</span>
        </span>
      </button>
      <div className="flex flex-col gap-3 px-4 pb-4 empty:hidden">
        <ContactHandledInfo message={message} />
        <ContactStatusActions message={message} onChanged={onChanged} onConflict={onChanged} />
      </div>
    </li>
  );
}

function ContactDrawer({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const [changed, setChanged] = useState<ContactRow | null>(null);
  const { data: read, error, loading, refetch } = useAdminFetch(async () => unwrap(await fetchContactMessage(id)), [id], { kind: "adminDetail", name: "contactMessage" });
  const data = changed ?? read;
  return (
    <Dialog open onClose={onClose} title={data ? data.name : "Message"} description={data ? data.email + (data.createdAt ? ", sent " + formatDateTime(data.createdAt) : "") : undefined} className="sm:ml-auto sm:max-w-md">
      {loading && !data ? <Skeleton className="h-40 w-full" aria-busy /> : null}
      {error !== null && !data ? (
        <div role="alert" className="flex flex-col gap-2 text-sm text-destructive">
          <p>{error.message}</p>
          <Button variant="outline" size="sm" onClick={refetch}>
            Try again
          </Button>
        </div>
      ) : null}
      {data ? (
        <div className="flex flex-col gap-3 text-sm" data-slot="contact-detail">
          <p className="whitespace-pre-wrap break-words">{data.message}</p>
          {/* Sprint 15 phase 9: answer from your own mail app; the address is the visitor's, the text stays yours. Nothing is sent from the console. */}
          <a
            href={"mailto:" + encodeURIComponent(data.email).replace(/%40/g, "@")}
            className="inline-flex min-h-11 w-fit items-center rounded-lg border border-border px-4 text-sm font-medium hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            Reply by email
          </a>
          {data.replies.length > 0 ? (
            <ul className="flex flex-col gap-2 border-t border-border pt-3" aria-label="Replies">
              {data.replies.map((reply, index) => (
                <li key={index} className="rounded-lg bg-muted/40 p-3">
                  <p className="text-xs text-muted-foreground">{reply.by}, by {reply.channel}{reply.at ? ", " + formatDateTime(reply.at) : ""}</p>
                  <p className="mt-1 whitespace-pre-wrap break-words">{reply.text}</p>
                </li>
              ))}
            </ul>
          ) : null}
          <div className="flex flex-col gap-3 border-t border-border pt-3 empty:hidden">
            <ContactHandledInfo message={data} />
            <ContactStatusActions
              message={data}
              withNote
              onChanged={(next) => {
                setChanged(next);
                onChanged();
              }}
              onConflict={() => {
                setChanged(null);
                refetch();
                onChanged();
              }}
            />
          </div>
        </div>
      ) : null}
    </Dialog>
  );
}
