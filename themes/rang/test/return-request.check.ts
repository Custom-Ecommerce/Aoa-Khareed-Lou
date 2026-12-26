/*
 * Sprint 17 (D-144, decision 22): a shopper can ask for a return in Rang, on the tracking page of a delivered order. The checks are the same for every theme
 * and live in packages/storefront-data/test/support. Run by: pnpm --filter @markaz/theme-rang test
 */
import { checkReturnForm } from "@markaz/storefront-data/test/return-form-theme";
import { OrderTrackingPage } from "../src/pages/orders";

checkReturnForm("rang", OrderTrackingPage).catch((error) => {
  console.error(error);
  process.exit(1);
});
