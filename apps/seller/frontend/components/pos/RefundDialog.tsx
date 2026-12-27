"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { posRefundAmount, type ManagerApproval, type PosCounterApprover, type PosRefundable, type PosSaleView } from "@markaz/contracts/pos";
import { Button } from "@/components/ui/button";
import { formatRs } from "@/lib/format";
import { useOnline } from "@/lib/hooks/use-online";
import { useStoreFetch } from "@/lib/hooks/use-store-fetch";
import { jsonInit, posPath, readAnswer } from "@/lib/pos-api";
import type { PosSaleRead } from "@/lib/pos-receipt-view";
import { createRefundSender, emptyRefundForm, formOfAttempt, parseRefundAttempt, refundBlockedReason, refundBody, refundErrorText, refundStorageKey, type RefundForm } from "@/lib/pos-refund";
import { ApprovalDialog } from "./ApprovalDialog";
import { RefundFields } from "./RefundFields";

export interface RefundDone {
  refund: { id: string };
  amount: number;
  sale: PosSaleView;
}

/** The kept refund of a sale. A blocked storage only loses the safety over a reload: this copy holds it while the counter is open. */
const memory = new Map<string, string>();
const store = {
  read(key: string): string | null {
    try {
      return window.localStorage.getItem(key) ?? memory.get(key) ?? null;
    } catch {
      return memory.get(key) ?? null;
    }
  },
  write(key: string, text: string | null): void {
    if (text === null) memory.delete(key);
    else memory.set(key, text);
    try {
      if (text === null) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, text);
    } catch {
      // Kept in memory above.
    }
  },
};

/**
 * Sprint 17 (decision 18): refunds some or all items of a counter sale with a manager PIN. One press is one refund: the button waits while it is sent, and a
 * refund without an answer goes again with its own key (createRefundSender). Mount it with key={sale.id}: each sale starts clean.
 */
export function RefundDialog({ storeId, sale, approvers, onClose, onDone }: { storeId: string; sale: PosSaleView; approvers: PosCounterApprover[]; onClose: () => void; onDone: (done: RefundDone) => void }) {
  const storeFetch = useStoreFetch();
  const online = useOnline();
  const [refundable, setRefundable] = useState<PosRefundable | null | undefined>(undefined);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [form, setForm] = useState<RefundForm>(emptyRefundForm);
  const [waiting, setWaiting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const keptAs = refundStorageKey(storeId, sale.id);

  const load = useCallback(async () => {
    setLoadError(null);
    const answer = await readAnswer<PosSaleRead>(storeFetch(posPath(storeId, `sales/${encodeURIComponent(sale.id)}`), { cache: "no-store" }));
    if (answer.ok && answer.data) setRefundable(answer.data.refundable ?? null);
    else setLoadError(answer.status === 0 ? "Could not reach the server." : (answer.message ?? "The sale could not be loaded."));
  }, [sale.id, storeFetch, storeId]);

  useEffect(() => {
    const kept = parseRefundAttempt(store.read(keptAs));
    if (kept) {
      setForm(formOfAttempt(kept));
      setWaiting(true);
      setError(refundErrorText(0, null, null));
    }
    void load();
  }, [keptAs, load]);

  const sender = useMemo(
    () =>
      createRefundSender<RefundDone>({
        read: () => store.read(keptAs),
        write: (text) => store.write(keptAs, text),
        post: (body, key) => readAnswer<RefundDone>(storeFetch(posPath(storeId, `sales/${encodeURIComponent(sale.id)}/refunds`), jsonInit("POST", body, { "Idempotency-Key": key }))),
      }),
    [keptAs, sale.id, storeFetch, storeId],
  );

  const blockedReason = waiting ? (online ? null : "No internet connection.") : refundBlockedReason({ online, busy, refundable: refundable ?? null, form });
  const amount = refundable && !waiting ? posRefundAmount(refundable, refundBody(refundable, form).items) : null;

  async function send(approval: ManagerApproval) {
    if (!refundable && !waiting) return;
    setBusy(true);
    setError(null);
    const outcome = await sender.send(refundable ? refundBody(refundable, form) : { items: [], method: form.method, reason: form.reason }, approval);
    if (outcome === null) return;
    setBusy(false);
    if (outcome.kind === "done") {
      onDone(outcome.data);
      return;
    }
    setWaiting(outcome.kind === "unknown");
    setError(refundErrorText(outcome.status, outcome.code, outcome.message));
    if (outcome.kind === "refused") void load();
  }

  return (
    <ApprovalDialog
      open
      approvers={approvers}
      title={`Refund receipt ${sale.receiptNumber}`}
      description={`Paid ${formatRs(sale.total)}${sale.refunded > 0 ? `, ${formatRs(sale.refunded)} refunded before` : ""}. A manager approves with their PIN.`}
      error={error}
      busy={busy}
      blocked={blockedReason !== null}
      approveLabel={amount !== null && amount > 0 ? `Refund ${formatRs(amount)}` : "Refund"}
      pinFirst={false}
      onCancel={() => {
        if (!busy) onClose();
      }}
      onApprove={(approval) => void send(approval)}
    >
      {loadError ? (
        <div className="flex flex-col items-start gap-2">
          <p className="text-sm text-destructive" role="alert">
            {loadError}
          </p>
          <Button type="button" variant="outline" className="h-12 px-4" onClick={() => void load()}>
            Try again
          </Button>
        </div>
      ) : refundable === undefined ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Loading…
        </p>
      ) : refundable === null ? (
        <p className="text-sm">Nothing is left to refund on this sale.</p>
      ) : (
        <>
          <RefundFields refundable={refundable} form={form} locked={busy || waiting} onChange={setForm} />
          {amount !== null && amount > 0 ? (
            <p className="flex items-baseline justify-between gap-3 rounded-lg bg-muted/60 p-3" aria-live="polite">
              <span>Give back</span>
              <span className="text-xl font-semibold tabular-nums">{formatRs(amount)}</span>
            </p>
          ) : blockedReason && !busy ? (
            <p className="text-sm text-muted-foreground">{blockedReason}</p>
          ) : null}
        </>
      )}
    </ApprovalDialog>
  );
}
