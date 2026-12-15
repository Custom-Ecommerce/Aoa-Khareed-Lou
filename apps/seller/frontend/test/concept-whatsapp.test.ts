import { test } from "node:test";
import assert from "node:assert/strict";
import { confirmationMessage } from "../lib/fraud-view";
import { formatRs } from "../lib/format";
import { EXAMPLE_MESSAGE, EXAMPLE_ORDER } from "../../../storefront/components/website/kit/whatsapp";

// Sprint 15 phase 6: the website themes (dusk, editorial, playful) show the WhatsApp confirmation message the portal prepares. They keep a copy (the marketing site cannot import the
// portal); this keeps the copy word for word the same as what the portal really sends.
test("the concepts' WhatsApp message is exactly the portal's confirmation message for the example order", () => {
  assert.equal(EXAMPLE_ORDER.total, formatRs(4180));
  const real = confirmationMessage({ ...EXAMPLE_ORDER });
  assert.equal(`${EXAMPLE_MESSAGE.english}\n${EXAMPLE_MESSAGE.urdu}`, real);
});
