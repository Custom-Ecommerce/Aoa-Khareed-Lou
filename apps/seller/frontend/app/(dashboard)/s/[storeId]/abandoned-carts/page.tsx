"use client";

import { useCallback, useEffect, useState } from "react";
import { MessageCircle, ShoppingCart, Trash2 } from "lucide-react";
import type { AbandonedCartList, SellerAbandonedCart } from "@markaz/contracts";
import { whatsappLink } from "@markaz/notifications/whatsapp";
import { FormAlert } from "@/components/auth/AccountCard";
import { PageHeader } from "@/components/dashboard/shared/PageHeader";
import { StatusBadge } from "@/components/dashboard/shared/StatusBadge";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { Button, buttonVariants } from "@/components/ui/button";
import { useActiveStoreId, useDashboard } from "@/lib/dashboard-context";
import { CART_TABS, cartErrorText, cartListQuery, cartWhatsappText, itemLine, minutesAgoText, type CartTab } from "@/lib/abandoned-carts-view";
import { displayPhone } from "@/lib/customer-view";
import { formatRs } from "@/lib/format";
import { useStoreFetch } from "@/lib/hooks/use-store-fetch";
import { ClientPager } from "@/components/dashboard/shared/ClientPager";
import { ConfirmDialog } from "@/components/dashboard/shared/ConfirmDialog";
import { ErrorState } from "@/components/dashboard/shared/ErrorState";
import { FilterChips } from "@/components/dashboard/shared/FilterChips";
import { TableSkeleton } from "@/components/dashboard/shared/TableSkeleton";

/**
 * Sprint 5 EP-28.US01.T04 (D-107): the carts shoppers left in this store, WhatsApp first. Each card shows the items and their value, how long ago
 * the shopper was there, and a button that opens wa.me with a prefilled message (no API: the seller sends it from their own phone). A cart
 * is kept only when the shopper gave a valid phone and agreed to be messaged, and it disappears after 7 days. 375 px first: one column of
 * cards, full-width 44 px buttons.
 */
export default function AbandonedCartsPage() {
  const storeId = useActiveStoreId();
  const { activeStore } = useDashboard();
  const storeFetch = useStoreFetch();
  const base = `/api/proxy/stores/${encodeURIComponent(storeId)}/abandoned-carts`;
  const [tab, setTab] = useState<CartTab>("open");
  const [page, setPage] = useState(1);
  const [list, setList] = useState<AbandonedCartList | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<SellerAbandonedCart | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const res = await storeFetch(`${base}?${cartListQuery(tab, page)}`, { cache: "no-store" });
      if (!res.ok) throw new Error("not ok");
      setList((await res.json()) as AbandonedCartList);
    } catch {
      setLoadError("The carts could not be loaded. Check your connection and try again.");
    }
  }, [base, page, storeFetch, tab]);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(cart: SellerAbandonedCart, run: () => Promise<Response>, done: string) {
    setBusyId(cart.id);
    setNotice(null);
    setError(null);
    try {
      const res = await run();
      if (!res.ok) {
        setError(cartErrorText(await res.json().catch(() => null)));
        return;
      }
      setNotice(done);
      await load();
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusyId(null);
    }
  }

  const markContacted = (cart: SellerAbandonedCart) =>
    act(
      cart,
      () => storeFetch(`${base}/${encodeURIComponent(cart.id)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "contacted" }) }),
      "Marked as contacted.",
    );
  const remove = async (cart: SellerAbandonedCart) => {
    await act(cart, () => storeFetch(`${base}/${encodeURIComponent(cart.id)}`, { method: "DELETE" }), "Cart removed.");
    setRemoving(null);
  };

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Abandoned carts"
        description="Shoppers who typed their phone number and agreed to be messaged, but did not order. Message them on WhatsApp from your own phone. A cart disappears after 7 days."
      />

      <FilterChips
        label="Cart status"
        items={CART_TABS.map((entry) => ({ value: entry.value, label: entry.label, count: entry.value === "open" && list ? list.openCount : undefined }))}
        isSelected={(value) => value === tab}
        onSelect={(value) => {
          setTab(value);
          setPage(1);
        }}
      />

      {error ? <FormAlert tone="error">{error}</FormAlert> : null}
      {notice ? <FormAlert tone="success">{notice}</FormAlert> : null}

      {loadError ? <ErrorState headingLevel={2} message={loadError} onRetry={() => void load()} /> : null}
      {list === null && !loadError ? <TableSkeleton label="Loading abandoned carts" withToolbar={false} rows={4} /> : null}
      {list && list.docs.length === 0 && !loadError ? (
        <EmptyState
          headingLevel={2}
          icon={<ShoppingCart className="size-7" strokeWidth={1.5} aria-hidden="true" />}
          title={tab === "open" ? "No open carts" : "No carts here"}
          description="When a shopper leaves a cart after giving their phone number and agreeing to be messaged, it appears here."
        />
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        {list?.docs.map((cart) => {
          const wa = whatsappLink(cart.phone, cartWhatsappText(activeStore.name, cart.items));
          const busy = busyId === cart.id;
          return (
            <article key={cart.id} className="flex min-w-0 flex-col rounded-2xl border border-border bg-card p-4 text-card-foreground" aria-label={`Cart of ${displayPhone(cart.phone)}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-heading text-lg font-semibold tabular-nums">{formatRs(cart.total)}</span>
                <StatusBadge status={cart.status} label={cart.status === "open" ? "Open" : cart.status === "contacted" ? "Contacted" : "Recovered"} />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {displayPhone(cart.phone)}, {minutesAgoText(cart.lastSeenAt)}
              </p>
              <ul className="mt-3 flex flex-col gap-1 rounded-xl border border-border p-3 text-sm" aria-label="Items in the cart">
                {cart.items.map((item) => (
                  <li key={item.productId + "|" + item.variantId} className="flex justify-between gap-3">
                    <span className="min-w-0 break-words">{itemLine(item)}</span>
                    <span className="shrink-0 text-muted-foreground">{formatRs(item.unitPrice * item.quantity)}</span>
                  </li>
                ))}
              </ul>
              {cart.status === "recovered" ? <p className="mt-3 text-sm font-medium">The shopper placed an order.</p> : null}
              {cart.status === "contacted" && cart.contactedAt ? <p className="mt-3 text-xs text-muted-foreground">Contacted {minutesAgoText(cart.contactedAt)}.</p> : null}

              {cart.status !== "recovered" ? (
                <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                  {wa ? (
                    <a
                      href={wa}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${buttonVariants({ variant: "default" })} min-h-11 w-full gap-2 sm:w-auto sm:flex-1 md:min-h-9`}
                      onClick={() => {
                        // Opening the chat marks the cart contacted (best effort: the page reloads the list when it answers).
                        if (cart.status === "open") void markContacted(cart);
                      }}
                    >
                      <MessageCircle className="size-4" aria-hidden="true" /> Message on WhatsApp
                    </a>
                  ) : null}
                  {cart.status === "open" ? (
                    <Button type="button" variant="outline" className="min-h-11 w-full sm:w-auto sm:flex-1 md:min-h-9" disabled={busy} onClick={() => void markContacted(cart)}>
                      Mark as contacted
                    </Button>
                  ) : null}
                </div>
              ) : null}
              <Button type="button" variant="ghost" className="mt-2 min-h-11 w-full text-muted-foreground sm:w-auto sm:self-end md:min-h-9" disabled={busy} onClick={() => setRemoving(cart)} aria-label={`Remove the cart of ${displayPhone(cart.phone)}`}>
                <Trash2 className="size-4" aria-hidden="true" /> Remove
              </Button>
            </article>
          );
        })}
      </div>

      {list ? <ClientPager page={list.page} totalPages={list.totalPages} onPage={setPage} /> : null}

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => (open ? undefined : setRemoving(null))}
        title={removing ? `Remove the cart of ${displayPhone(removing.phone)}?` : "Remove this cart?"}
        description="It leaves this list now instead of after 7 days. Nothing is sent to the shopper."
        confirmLabel="Remove cart"
        busyLabel="Removing…"
        cancelLabel="Keep it"
        busy={removing !== null && busyId === removing.id}
        destructive
        onConfirm={() => (removing ? void remove(removing) : undefined)}
      />
    </div>
  );
}
