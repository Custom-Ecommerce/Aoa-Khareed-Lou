"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { POS_VOID_REASON_MAX, pakistanDayOf, type ManagerApproval, type PosCounterApprover, type PosSaleView } from "@markaz/contracts/pos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatRs } from "@/lib/format";
import { useStoreFetch } from "@/lib/hooks/use-store-fetch";
import { jsonInit, posPath, readAnswer } from "@/lib/pos-api";
import { canRefund } from "@/lib/pos-refund";
import { canVoid, voidErrorText, voidReasonProblem } from "@/lib/pos-shift-view";
import { storeHref } from "@/lib/store-routes";
import { ApprovalDialog } from "./ApprovalDialog";
import { RefundDialog, type RefundDone } from "./RefundDialog";

/**
 * Sprint 10 (S10-B4): the recent counter sales (a cashier's own; the owner and a manager see the store's). Each opens its receipt again; a sale of today with
 * no refund can be voided with a manager PIN and a reason (S10-B3: the stock goes back, the cash comes out of this drawer).
 * Sprint 17 (decision 18): a sale is also found by its receipt number, and Refund gives back some or all of it, on any day.
 */
export function RecentSalesSheet({
  storeId,
  open,
  onOpenChange,
  approvers,
}: {
  storeId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  approvers: PosCounterApprover[];
}) {
  const storeFetch = useStoreFetch();
  const [sales, setSales] = useState<PosSaleView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [voiding, setVoiding] = useState<PosSaleView | null>(null);
  const [reason, setReason] = useState("");
  const [voidError, setVoidError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ text: string; receiptHref?: string } | null>(null);
  const [refunding, setRefunding] = useState<PosSaleView | null>(null);
  /** What is typed in the receipt box, and the number the list is limited to ("" is the recent sales). */
  const [receiptText, setReceiptText] = useState("");
  const [receipt, setReceipt] = useState("");

  const load = useCallback(async () => {
    setError(null);
    const answer = await readAnswer<{ sales: PosSaleView[] }>(storeFetch(posPath(storeId, receipt === "" ? "sales" : `sales?receipt=${encodeURIComponent(receipt)}`), { cache: "no-store" }));
    if (answer.ok && answer.data) setSales(answer.data.sales);
    else setError(answer.status === 0 ? "Could not reach the server." : (answer.message ?? "The sales could not be loaded."));
  }, [receipt, storeFetch, storeId]);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  useEffect(() => {
    if (!open) return;
    setDone(null);
    setReceipt("");
    setReceiptText("");
  }, [open]);

  function find(text: string) {
    setDone(null);
    setSales(null);
    setReceiptText(text);
    if (text.trim() === receipt) void load();
    else setReceipt(text.trim());
  }

  function refunded(result: RefundDone) {
    setDone({
      text: `${formatRs(result.amount)} was refunded on receipt ${result.sale.receiptNumber}.`,
      receiptHref: storeHref(storeId, `/pos/receipts/${encodeURIComponent(result.sale.id)}?refund=${encodeURIComponent(result.refund.id)}`),
    });
    setRefunding(null);
    void load();
  }

  async function voidSale(approval: ManagerApproval) {
    if (!voiding) return;
    const problem = voidReasonProblem(reason);
    if (problem) {
      setVoidError(problem);
      return;
    }
    setBusy(true);
    setVoidError(null);
    const answer = await readAnswer<{ sale: PosSaleView }>(
      storeFetch(posPath(storeId, `sales/${encodeURIComponent(voiding.id)}/void`), jsonInit("POST", { approval, reason: reason.trim() })),
    );
    setBusy(false);
    if (answer.ok) {
      setDone({ text: `Receipt ${voiding.receiptNumber} was voided. Its stock is back.` });
      setVoiding(null);
      setReason("");
      void load();
      return;
    }
    setVoidError(voidErrorText(answer.status, answer.code, answer.message));
  }

  const today = pakistanDayOf(new Date());

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
          <SheetHeader className="border-b px-4 py-3">
            <SheetTitle>Recent sales</SheetTitle>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            <form
              className="mb-3 flex items-end gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                find(receiptText);
              }}
            >
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <Label htmlFor="find-receipt">Receipt number</Label>
                <Input id="find-receipt" autoComplete="off" className="h-12 text-base" maxLength={40} value={receiptText} onChange={(event) => setReceiptText(event.target.value)} placeholder="POS-TILL1-000123" />
              </div>
              <Button type="submit" variant="outline" className="h-12 px-4">
                Find
              </Button>
              {receipt !== "" ? (
                <Button type="button" variant="ghost" className="h-12 px-3" onClick={() => find("")}>
                  Show all
                </Button>
              ) : null}
            </form>
            {done ? (
              <div className="mb-3 flex flex-col items-start gap-2 rounded-lg bg-muted/60 p-3 text-sm" role="status">
                <p>{done.text}</p>
                {done.receiptHref ? (
                  <Button variant="outline" className="h-12 px-4" render={<Link href={done.receiptHref} target="_blank" rel="noopener" />}>
                    Refund receipt
                  </Button>
                ) : null}
              </div>
            ) : null}
            {error ? (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : sales === null ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Loading…
              </p>
            ) : sales.length === 0 ? (
              <p className="text-sm text-muted-foreground">{receipt === "" ? "No counter sales yet." : "No counter sale has this receipt number. Type it as it is printed on the receipt."}</p>
            ) : (
              <ul className="flex flex-col divide-y">
                {sales.map((sale) => (
                  <li key={sale.id} className="flex flex-col gap-2 py-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-medium">{sale.receiptNumber}</span>
                      <span className="font-semibold tabular-nums">{formatRs(sale.total)}</span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {new Date(sale.createdAt).toLocaleString("en-PK", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Karachi" })}
                      {sale.voidedAt ? ", voided" : sale.refunded > 0 ? `, ${formatRs(sale.refunded)} refunded` : ""}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" className="h-12 px-4" render={<Link href={storeHref(storeId, `/pos/receipts/${encodeURIComponent(sale.id)}`)} target="_blank" rel="noopener" />}>
                        Receipt
                      </Button>
                      {canRefund(sale) ? (
                        <Button variant="outline" className="h-12 px-4" onClick={() => setRefunding(sale)}>
                          Refund
                        </Button>
                      ) : null}
                      {canVoid(sale, today) ? (
                        <Button
                          variant="destructive"
                          className="h-12 px-4"
                          onClick={() => {
                            setVoiding(sale);
                            setReason("");
                            setVoidError(null);
                          }}
                        >
                          Void
                        </Button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </SheetContent>
      </Sheet>
      <ApprovalDialog
        open={voiding !== null}
        approvers={approvers}
        title={voiding ? `Void receipt ${voiding.receiptNumber}` : "Void"}
        description={voiding ? `${formatRs(voiding.total)} goes back to the customer and the stock returns to the shelf. A manager approves with their PIN.` : ""}
        error={voidError}
        busy={busy}
        onCancel={() => setVoiding(null)}
        onApprove={(approval) => void voidSale(approval)}
      >
        <div className="flex flex-col gap-1">
          <Label htmlFor="void-reason">Reason</Label>
          <Input id="void-reason" autoComplete="off" className="h-12 text-base" maxLength={POS_VOID_REASON_MAX} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="For example: wrong item rung up" />
        </div>
      </ApprovalDialog>
      {refunding ? <RefundDialog key={refunding.id} storeId={storeId} sale={refunding} approvers={approvers} onClose={() => { setRefunding(null); void load(); }} onDone={refunded} /> : null}
    </>
  );
}
