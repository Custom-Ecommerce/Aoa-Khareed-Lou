"use client";

import type { CheckoutPageProps } from "@markaz/storefront-data";
import { useCheckoutStartEvent } from "@markaz/storefront-data/client";
import { CheckoutSection } from "../components/checkout/checkout-section";
import { useStilettoChrome } from "../adapters/chrome-context";

export function CheckoutPage(_props: CheckoutPageProps) {
  const { content } = useStilettoChrome();
  useCheckoutStartEvent();
  return (
    <div className="min-h-screen bg-[var(--nav-mobile-bg)]">
      <main className="relative">
        <h1 className="sr-only">Checkout</h1>
        <CheckoutSection logoSrc={content.navConfig.menuLogo} />
      </main>
    </div>
  );
}
