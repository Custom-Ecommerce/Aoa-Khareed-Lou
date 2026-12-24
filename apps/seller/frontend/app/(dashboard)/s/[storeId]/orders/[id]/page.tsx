"use client";

import { taxRowLabel } from "@/lib/tax-view";
import type { DashboardOrderDetail, OrderStockRestore } from "@markaz/contracts";
import { useCallback, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useStoreFetch } from "@/lib/hooks/use-store-fetch";
import { useStoreQuery } from "@/lib/hooks/use-dashboard-fetch";
import { useDashboard } from "@/lib/dashboard-context";
import { orderForRole } from "@/lib/role-access";
import { storeHref } from "@/lib/store-routes";
import { formatDateTime as dateTime, formatRs as money } from "@/lib/format";
import { ArrowLeft, Phone } from "lucide-react";
import { StatusSteps } from "@/components/dashboard/orders/StatusSteps";
import { AddNoteBox } from "@/components/dashboard/orders/detail/AddNoteBox";
import { CancelOrderDialog } from "@/components/dashboard/orders/detail/CancelOrderDialog";
import { stockNoticeText } from "@/components/dashboard/orders/detail/cancel-stock";
import { NOTE_MAX } from "@/components/dashboard/orders/detail/courier-form";
import { DispatchDialog } from "@/components/dashboard/orders/detail/DispatchDialog";
import { EditTrackingDialog } from "@/components/dashboard/orders/detail/EditTrackingDialog";
import { MarkCollectedDialog } from "@/components/dashboard/orders/detail/MarkCollectedDialog";
import { OrderTimeline } from "@/components/dashboard/orders/detail/OrderTimeline";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { ConfirmationBadge, RiskFlagChips } from "@/components/dashboard/orders/ConfirmationBits";
import { ConfirmationPanel } from "@/components/dashboard/orders/ConfirmationPanel";
import { CustomerWhatsappButton } from "@/components/dashboard/orders/CustomerWhatsappButton";
import { EarlierAddresses } from "@/components/dashboard/orders/EarlierAddresses";
import { ErrorState } from "@/components/dashboard/shared/ErrorState";
import { PageHeader } from "@/components/layout/PageContainer";
import {
  ORDER_STATUS_LABEL,
  OrderStatusBadge,
  PAYMENT_METHOD_LABEL,
  PaymentStatusBadge,
} from "@/components/dashboard/shared/StatusBadge";

// EP-02 OB-1b: the order detail, read only. Data comes from GET /api/dashboard/orders/:id (proxy to the seller backend's
// GET /api/orders/:id), in the DashboardOrderDetail shape.

/** One button per allowed next status (OB-2). The flow itself comes from the API's allowedNext, never from here. */
const ACTION_LABEL: Record<string, string> = {
  confirmed: "Confirm order",
  processing: "Start processing",
  dispatched: "Mark as dispatched",
  delivered: "Mark as delivered",
};

/** Moves that ask first. Dispatch has its own courier form (OB-4). */
const CONFIRM_COPY: Record<string, { title: string; description: string }> = {
  delivered: {
    title: "Mark this order as delivered?",
    description: "Do this once the customer has received the parcel. This is the last step of the order.",
  },
};

interface ActionError {
  message: string;
  /** The move to try again, for errors that are worth retrying as they are. */
  retry: string | null;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <span className="text-muted-foreground">{label}</span>
      <span className="min-w-0 break-words text-right">{children}</span>
    </div>
  );
}

function DetailSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading order">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-5 w-64" />
      <Skeleton className="h-40 w-full rounded-2xl" />
      <Skeleton className="h-32 w-full rounded-2xl" />
    </div>
  );
}


// EP-02 OB-5a: COD collected, internal notes and the timeline.

const ORDER_CHANGED_MESSAGE = "This order was changed by someone else or in another tab, so it was not marked collected. It has been refreshed; check its status.";

export default function OrderDetailPage() {
  const params = useParams<{ storeId: string; id: string }>();
  // Keyed on the order: another one starts with nothing of this one (dialogs, notices, what was read).
  return <OrderDetail key={params.id} params={params} />;
}

function OrderDetail({ params }: { params: { storeId: string; id: string } }) {
  const storeFetch = useStoreFetch();
  const { activeStore } = useDashboard();
  // S12-B3: read through the cache layer. Always asked afresh on opening; after a save it is read again quietly.
  const query = useStoreQuery<DashboardOrderDetail>("orderDetail", `/api/dashboard/orders/${params.id}`);
  const { refetch } = query;
  const [running, setRunning] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [actionError, setActionError] = useState<ActionError | null>(null);
  const [stockNotice, setStockNotice] = useState<string | null>(null);
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState<string | null>(null);
  const [confirmNote, setConfirmNote] = useState("");

  const load = useCallback(() => {
    setActionError(null);
    setStockNotice(null);
    setPaymentMessage(null);
    void refetch();
  }, [refetch]);

  /** After a cancel: show what happened to the stock, then read the order again (quietly). */
  async function handleCancelled(result: OrderStockRestore): Promise<void> {
    setActionError(null);
    setStockNotice(stockNoticeText(result));
    await refetch();
  }

  /** 409 or 422 from cancel: the order moved on (or was already cancelled) elsewhere. */
  async function handleCancelConflict(): Promise<void> {
    setStockNotice(null);
    setActionError({
      message: "This order was changed by someone else or in another tab, so it was not cancelled. It has been refreshed; check its status.",
      retry: null,
    });
    await refetch();
  }

  /** Sends one move, then always reads the order again from the server (no optimistic update). */
  async function runTransition(target: string, note?: string): Promise<void> {
    setRunning(target);
    setActionError(null);
    try {
      const res = await storeFetch(`/api/dashboard/orders/${params.id}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: target, ...(note && note.trim() ? { note: note.trim().slice(0, NOTE_MAX) } : {}) }),
      });
      if (res.status === 409 || res.status === 422) {
        setActionError({
          message: "This order was changed by someone else or in another tab. It has been refreshed, so check its status and try again.",
          retry: null,
        });
      } else if (!res.ok) {
        setActionError({ message: "Could not save this change. Check your connection and try again.", retry: target });
      }
      await refetch();
    } catch {
      setActionError({ message: "Could not save this change. Check your connection and try again.", retry: target });
    } finally {
      setRunning(null);
      setConfirming(null);
    }
  }

  function startTransition(target: string): void {
    if (target === "dispatched") {
      setDispatchOpen(true);
      return;
    }
    if (CONFIRM_COPY[target]) {
      setConfirmNote("");
      setConfirming(target);
    } else void runTransition(target);
  }

  /** After a dispatch or a tracking edit: read the order again quietly. */
  async function handleSaved(): Promise<void> {
    setActionError(null);
    await refetch();
  }

  /** 409 or 422 from the dispatch or the tracking edit: the order moved on elsewhere. */
  async function handleChangedElsewhere(): Promise<void> {
    setActionError({
      message: "This order was changed by someone else or in another tab, so nothing was saved. It has been refreshed; check its status.",
      retry: null,
    });
    await refetch();
  }

  const backLink = (
    <Link href={storeHref(params.storeId, "/orders")} className="inline-flex min-h-11 w-fit items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:underline md:min-h-0">
      <ArrowLeft className="size-4" aria-hidden="true" />
      All orders
    </Link>
  );

  const order = query.data?.id ? orderForRole(activeStore.role, query.data) : null;

  // A re-read that fails keeps the order on screen; these are only for a page that has nothing to show yet.
  if (order === null) {
    return (
      <div className="flex min-w-0 flex-col gap-6">
        {backLink}
        {query.loading ? (
          <DetailSkeleton />
        ) : query.errorStatus === 404 ? (
          <EmptyState headingLevel={2} title="Order not found" description="This order does not exist in this store." />
        ) : (
          <ErrorState message="Could not load this order." onRetry={load} />
        )}
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      {backLink}

      {/* Header */}
      <div className="flex flex-col gap-2">
        <PageHeader title={order.orderId} />
        <div className="flex flex-wrap items-center gap-2">
          <OrderStatusBadge status={order.status} />
          <PaymentStatusBadge status={order.paymentStatus} />
          <ConfirmationBadge status={order.confirmationStatus} />
          <span className="text-sm text-muted-foreground">Placed {dateTime(order.createdAt)}</span>
        </div>
        <RiskFlagChips flags={order.riskFlags} />
      </div>

      <StatusSteps status={order.status} createdAt={order.createdAt} history={order.statusHistory} />

      {/* Sprint 5 EP-11.US01.T05: the phone confirmation, above the actions: a dispatch is refused until it is done. */}
      <ConfirmationPanel storeId={params.storeId} order={order} onChanged={refetch} />

      {/* Actions: one button per allowedNext entry from the API, plus Cancel while canCancel (OB-3). Notes, payment and
          print arrive in OB-4 and OB-5. */}
      <section aria-label="Order actions" data-slot="order-actions" className="flex flex-col gap-3 empty:hidden">
        {stockNotice ? (
          <p role="status" className="rounded-xl border bg-muted/40 p-3 text-sm">
            {stockNotice}
          </p>
        ) : null}

        {order.allowedNext.length > 0 || order.canCancel ? (
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {order.allowedNext.map((target) => (
              <Button
                key={target}
                variant="clay"
                className="h-11 w-full sm:w-auto"
                disabled={running !== null}
                onClick={() => startTransition(target)}
              >
                {running === target ? "Saving…" : ACTION_LABEL[target] ?? ORDER_STATUS_LABEL[target] ?? target}
              </Button>
            ))}
            {order.canCancel ? (
              <CancelOrderDialog
                order={order}
                disabled={running !== null}
                onCancelled={handleCancelled}
                onConflict={handleCancelConflict}
              />
            ) : null}
          </div>
        ) : order.status === "delivered" ? (
          <p className="text-sm text-muted-foreground">No further steps. This order is delivered.</p>
        ) : null}

        {order.status !== "cancelled" && order.status !== "returned" ? (
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <Button
              variant="clay-soft"
              className="h-11 w-full sm:h-9 sm:w-auto"
              render={<a href={storeHref(params.storeId, `/orders/print?ids=${order.id}&mode=label`)} target="_blank" rel="noopener" />}
            >
              Print label
            </Button>
            <Button
              variant="clay-soft"
              className="h-11 w-full sm:h-9 sm:w-auto"
              render={<a href={storeHref(params.storeId, `/orders/print?ids=${order.id}&mode=slip`)} target="_blank" rel="noopener" />}
            >
              Print packing slip
            </Button>
          </div>
        ) : null}

        {actionError ? (
          <div role="alert" className="flex flex-col gap-2 rounded-xl border border-destructive/20 bg-destructive/8 p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
            <span>{actionError.message}</span>
            {actionError.retry ? (
              <Button
                variant="clay-soft"
                className="h-11 w-full sm:h-9 sm:w-auto"
                disabled={running !== null}
                onClick={() => actionError.retry && void runTransition(actionError.retry)}
              >
                Try again
              </Button>
            ) : null}
          </div>
        ) : null}
      </section>

      <AlertDialog open={confirming !== null} onOpenChange={(open) => (!open && running === null ? setConfirming(null) : undefined)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirming ? CONFIRM_COPY[confirming]?.title : ""}</AlertDialogTitle>
            <AlertDialogDescription>{confirming ? CONFIRM_COPY[confirming]?.description : ""}</AlertDialogDescription>
          </AlertDialogHeader>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">
              Note <span className="font-normal text-muted-foreground">(optional, for your team)</span>
            </span>
            <Textarea value={confirmNote} onChange={(event) => setConfirmNote(event.target.value)} maxLength={NOTE_MAX} disabled={running !== null} />
          </label>
          <AlertDialogFooter>
            <AlertDialogCancel className="h-11 w-full sm:h-9 sm:w-auto" disabled={running !== null}>
              Not yet
            </AlertDialogCancel>
            <AlertDialogAction
              className="h-11 w-full sm:h-9 sm:w-auto"
              disabled={running !== null}
              onClick={() => confirming && void runTransition(confirming, confirmNote)}
            >
              {running !== null ? "Saving…" : confirming ? ACTION_LABEL[confirming] : ""}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <DispatchDialog
        order={order}
        open={dispatchOpen}
        onOpenChange={setDispatchOpen}
        onDone={handleSaved}
        onConflict={handleChangedElsewhere}
      />

      {/* Two columns from 1024 px. The customer comes first in the page, so on a phone the number to call is at the top; on a wide screen it sits on the right. */}
      <div className="grid min-w-0 gap-6 lg:grid-cols-3 lg:items-start">
        <div data-column="customer" className="flex min-w-0 flex-col gap-6 lg:order-2">
          <Card>
            <CardHeader>
              <CardTitle><h2>Customer and delivery</h2></CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-1 text-sm">
              <p className="break-words font-medium">{order.customerName ?? "—"}</p>
              {order.phone ? (
                <a href={`tel:${order.phone.replace(/[^+\d]/g, "")}`} className="inline-flex min-h-11 w-fit items-center gap-2 font-mono text-primary-ink underline-offset-4 hover:underline md:min-h-8">
                  <Phone className="size-4" aria-hidden="true" />
                  {order.phone}
                </a>
              ) : null}
              {order.customerWhatsapp ? <p className="font-mono">WhatsApp: {order.customerWhatsapp}</p> : null}
              {order.customerEmail ? <p className="break-all">{order.customerEmail}</p> : null}
              <h3 className="mt-2 text-xs font-semibold text-muted-foreground">Deliver to</h3>
              {order.address ? <p className="break-words">{order.address}</p> : null}
              {order.city ? <p>{order.city}</p> : null}
              {!order.address && !order.city ? <p className="text-muted-foreground">No delivery address on this order.</p> : null}
              <CustomerWhatsappButton order={order} />
              <EarlierAddresses storeId={params.storeId} order={order} />
              {order.customerNote ? (
                <div className="mt-2 rounded-xl border bg-muted/40 p-3">
                  <p className="mb-1 text-xs font-medium text-muted-foreground">Note from the customer</p>
                  <p className="whitespace-pre-wrap break-words">{order.customerNote}</p>
                </div>
              ) : null}
            </CardContent>
          </Card>

          {order.courier || order.trackingNumber || order.trackingUrl || order.canEditTracking ? (
            <Card>
              <CardHeader>
                <CardTitle><h2>Courier and tracking</h2></CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-2 text-sm">
                {order.canEditTracking && !order.courier && !order.trackingNumber ? (
                  <p className="text-muted-foreground">No courier or tracking number saved yet.</p>
                ) : null}
                {order.courier ? <Row label="Courier">{order.courier}</Row> : null}
                {order.trackingNumber ? (
                  <Row label="Tracking number">
                    <span className="break-all font-mono">{order.trackingNumber}</span>
                  </Row>
                ) : null}
                {order.trackingUrl ? (
                  <Row label="Tracking link">
                    <a href={order.trackingUrl} target="_blank" rel="noopener noreferrer" className="break-all text-primary-ink underline-offset-4 hover:underline">
                      Open tracking page
                    </a>
                  </Row>
                ) : null}
                {order.canEditTracking ? (
                  <div className="pt-1">
                    <EditTrackingDialog order={order} onDone={handleSaved} onConflict={handleChangedElsewhere} />
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ) : null}

          {order.status === "cancelled" && (order.cancelledAt || order.cancelReason) ? (
            <Card>
              <CardHeader>
                <CardTitle><h2>Cancellation</h2></CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-2 text-sm">
                {order.cancelledAt ? <Row label="Cancelled">{dateTime(order.cancelledAt)}</Row> : null}
                {order.cancelReason ? <Row label="Reason">{order.cancelReason}</Row> : null}
              </CardContent>
            </Card>
          ) : null}
        </div>
        <div data-column="order" className="flex min-w-0 flex-col gap-6 lg:order-1 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle><h2>Items</h2></CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-sm">
              <ul className="flex flex-col divide-y">
                {order.items.map((item, i) => (
                  <li key={i} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 py-2 first:pt-0">
                    <span className="min-w-0 flex-1">
                      <span className="block break-words font-medium">{item.productTitle}</span>
                      <span className="block break-words text-xs text-muted-foreground">
                        {item.variantTitle !== "Default" ? item.variantTitle : null}
                        {item.variantTitle !== "Default" && item.sku ? " · " : null}
                        {item.sku ? `SKU ${item.sku}` : null}
                      </span>
                      <span className="block text-xs text-muted-foreground tabular-nums">
                        {money(item.unitPrice)} × {item.quantity}
                      </span>
                    </span>
                    <span className="tabular-nums font-medium">{money(item.lineTotal)}</span>
                  </li>
                ))}
              </ul>
              <div className="flex flex-col gap-1 border-t pt-3">
                <Row label="Subtotal">
                  <span className="tabular-nums">{money(order.subtotal)}</span>
                </Row>
                <Row label="Delivery">
                  <span className="tabular-nums">{order.deliveryCharges === 0 ? "Free" : money(order.deliveryCharges)}</span>
                </Row>
                {order.discountAmount > 0 ? (
                  <Row label={order.discountCode ? "Discount (" + order.discountCode + ")" : "Discount"}>
                    <span className="tabular-nums">-{money(order.discountAmount)}</span>
                  </Row>
                ) : null}
                {order.taxAmount && order.taxAmount > 0 ? (
                  <Row label={taxRowLabel(order.taxLabel, order.taxMode, order.taxRatePercent)}>
                    <span className="tabular-nums">{money(order.taxAmount)}</span>
                  </Row>
                ) : null}
                <Row label="Total">
                  <span className="tabular-nums font-semibold">{money(order.total)}</span>
                </Row>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle><h2>Payment</h2></CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm">
              <Row label="Method">{order.paymentMethod ? PAYMENT_METHOD_LABEL[order.paymentMethod] : "—"}</Row>
              <Row label="Status">
                <PaymentStatusBadge
                  status={order.paymentStatus}
                  label={order.paymentMethod === "card" && order.paymentStatus === "unpaid" ? "Awaiting payment" : undefined}
                />
              </Row>
              {order.paidAt ? <Row label="Paid">{dateTime(order.paidAt)}</Row> : null}
              {order.stripeSessionId ? (
                <Row label="Card payment reference">
                  <span className="font-mono text-xs break-all">{order.stripeSessionId}</span>
                </Row>
              ) : null}
              {order.collectedAt ? <Row label="Collected">{dateTime(order.collectedAt)}</Row> : null}
              {order.collectedAmount !== null ? (
                <Row label="Amount collected">
                  <span className="tabular-nums">{money(order.collectedAmount)}</span>
                </Row>
              ) : null}
              {paymentMessage ? (
                <p role="alert" className="rounded-xl border border-destructive/20 bg-destructive/8 p-3">
                  {paymentMessage}
                </p>
              ) : null}
              {order.canMarkCollected ? (
                <div className="pt-1">
                  <MarkCollectedDialog
                    order={order}
                    onDone={async () => {
                      setPaymentMessage(null);
                      await refetch();
                    }}
                    onConflict={async () => {
                      setPaymentMessage(ORDER_CHANGED_MESSAGE);
                      await refetch();
                    }}
                  />
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle><h2>Timeline</h2></CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4 text-sm">
              <AddNoteBox orderId={order.id} onAdded={refetch} />
              <OrderTimeline entries={order.timeline} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
