/*
 * Sprint 17 (D-144, decision 22): the return form of Stiletto keeps working on the logic it now shares with Milli, Rang and Noor. The checks are the same for
 * every theme and live in packages/storefront-data/test/support. Run by: pnpm --filter @markaz/theme-stiletto test
 */
import { createElement } from "react";
import { checkReturnForm } from "@markaz/storefront-data/test/return-form-theme";
import { StilettoChromeProvider, type StilettoChrome } from "../src/adapters/chrome-context";
import { OrderTrackingPage } from "../src/pages/order-tracking-page";

const chrome = { store: {}, categories: [], content: { brandName: "Test store", navConfig: { menuLogo: null } } } as unknown as StilettoChrome;

checkReturnForm("stiletto", OrderTrackingPage, (page) => createElement(StilettoChromeProvider, { value: chrome }, page)).catch((error) => {
  console.error(error);
  process.exit(1);
});
