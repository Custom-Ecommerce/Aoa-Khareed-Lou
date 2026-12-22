// Store settings: delivery pricing, message overrides, COD while card is not available. Split from test/store-settings.test.ts (S13-B3); the shared stubs, hooks and helpers are in ./support/store-settings-world.ts.
import { STORE_A, T0, stores, audits, tokenA, tokenB, tokenAdmin, settingsGET, params, req, save, fieldOf, type Body, CARD_ON, withCardEnv, store } from './support/store-settings-world';
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { computeTotals, priceCart } from '../src/lib/storefront/pricing';

const line = (unitPrice: number) => ({ unitPrice, qty: 1, deliveryCharge: null });

test('a city override beats the default; an unlisted or missing city pays the default; the city is matched loosely', () => {
  assert.equal(computeTotals([line(1000)], { ...store, city: 'Karachi' }).deliveryCharges, 400);
  assert.equal(computeTotals([line(1000)], { ...store, city: '  dera  ghazi khan ' }).deliveryCharges, 600);
  assert.equal(computeTotals([line(1000)], { ...store, city: 'Multan' }).deliveryCharges, 250);
  assert.equal(computeTotals([line(1000)], { ...store, city: null }).deliveryCharges, 250);
  assert.equal(computeTotals([{ ...line(1000), deliveryCharge: 100 }], { ...store, city: 'Karachi' }).deliveryCharges, 100, "a product's own charge still wins");
});

test('the free-delivery threshold is judged on the item subtotal after the discount', () => {
  const rule = { _id: 'd1', code: 'HALF', type: 'percentage', value: 50, isActive: true };
  const priced = priceCart([line(6000)], { ...store, city: 'Karachi' }, { code: 'HALF', rule }, T0);
  assert.equal(priced.totals.discount, 3000);
  assert.equal(priced.totals.deliveryCharges, 400, 'after the discount 3000 is below 5000');
  assert.equal(priceCart([line(6000)], store, null, T0).totals.deliveryCharges, 0, 'without the code 6000 is over the line');
});

test('a rate change never changes an old order: the order keeps its own delivery amount', () => {
  const order = { deliveryCharges: computeTotals([line(1000)], store).deliveryCharges };
  const later = computeTotals([line(1000)], { ...store, deliveryRate: 999 });
  assert.equal(order.deliveryCharges, 250);
  assert.equal(later.deliveryCharges, 999);
});

// --------------------------------------------------------------------------------- message overrides (SB-8, EP-07.US02.T02)

test('the WhatsApp text and the email footer are saved in the messages group, read back, and cleared with an empty string', async () => {
  const res = await save({ messages: { whatsappTemplate: 'Hi {customerName}, order {orderNumber} from {storeName}: {trackingLink}', emailFooter: 'Questions? Call 0300 1234567.' } });
  assert.equal(res.status, 200);
  const { settings } = (await res.json()) as { settings: any };
  assert.deepEqual(settings.messages, { whatsappTemplate: 'Hi {customerName}, order {orderNumber} from {storeName}: {trackingLink}', emailFooter: 'Questions? Call 0300 1234567.', abandonedCartEmail: false });
  assert.equal(stores[STORE_A]!.storefront.whatsappTemplate, 'Hi {customerName}, order {orderNumber} from {storeName}: {trackingLink}');
  assert.equal(stores[STORE_A]!.storefront.deliveryRate, 250, 'the other storefront keys are kept');

  const read = await settingsGET(req(STORE_A, tokenA, undefined, 'GET'), params(STORE_A));
  assert.equal(((await read.json()) as { settings: any }).settings.messages.emailFooter, 'Questions? Call 0300 1234567.');

  const cleared = await save({ messages: { whatsappTemplate: '' } });
  assert.equal(((await cleared.json()) as { settings: any }).settings.messages.whatsappTemplate, null);
  assert.equal(stores[STORE_A]!.storefront.emailFooter, 'Questions? Call 0300 1234567.', 'only the named field was cleared');
});

test('a WhatsApp text with a variable that does not exist is a 400 naming the field; so are too long and HTML', async () => {
  assert.equal(await fieldOf(await save({ messages: { whatsappTemplate: 'Hi {customerName}, your {parcelColour} is ready' } })), 'messages.whatsappTemplate');
  assert.equal(await fieldOf(await save({ messages: { whatsappTemplate: 'x'.repeat(501) } })), 'messages.whatsappTemplate');
  assert.equal(await fieldOf(await save({ messages: { whatsappTemplate: 'Hi <b>there</b>' } })), 'messages.whatsappTemplate');
  assert.equal(await fieldOf(await save({ messages: { emailFooter: 'x'.repeat(301) } })), 'messages.emailFooter');
  assert.equal(await fieldOf(await save({ messages: { emailFooter: '<script>x</script>' } })), 'messages.emailFooter');
  assert.equal((await save({ messages: { whatsappTemplate: 'x'.repeat(500), emailFooter: 'y'.repeat(300) } })).status, 200);
  assert.equal(stores[STORE_A]!.storefront.whatsappTemplate, 'x'.repeat(500));
});

test('the messages group is for the owner only: Seller B and an admin cannot change it', async () => {
  assert.equal((await save({ messages: { emailFooter: 'Hacked' } }, tokenB)).status, 403);
  assert.equal((await save({ messages: { emailFooter: 'Hacked' } }, tokenAdmin)).status, 403);
  assert.equal(stores[STORE_A]!.storefront.emailFooter, undefined);
});

// Sprint 5 EP-28.US01.T05 (D-107): the optional abandoned cart email switch, in the messages group.
test('the abandoned cart email is OFF by default: the settings answer says false and nothing is stored until the seller turns it on', async () => {
  const read = await settingsGET(req(STORE_A, tokenA, undefined, 'GET'), params(STORE_A));
  assert.equal(((await read.json()) as { settings: any }).settings.messages.abandonedCartEmail, false);
  assert.equal(stores[STORE_A]!.paymentSettings.abandonedCartEmail, undefined);
});

test('the switch is saved in the messages group, kept private (paymentSettings, never the public storefront object), read back, and can be turned off again', async () => {
  const on = await save({ messages: { abandonedCartEmail: true } });
  assert.equal(on.status, 200);
  assert.equal(((await on.json()) as { settings: any }).settings.messages.abandonedCartEmail, true);
  assert.equal(stores[STORE_A]!.paymentSettings.abandonedCartEmail, true);
  assert.equal('abandonedCartEmail' in stores[STORE_A]!.storefront, false, 'the public storefront object never carries it');
  assert.equal(stores[STORE_A]!.storefront.deliveryRate, 250, 'the other storefront keys are kept');

  const read = await settingsGET(req(STORE_A, tokenA, undefined, 'GET'), params(STORE_A));
  assert.equal(((await read.json()) as { settings: any }).settings.messages.abandonedCartEmail, true);

  const other = await save({ messages: { emailFooter: 'Questions? Call 0300 1234567.' } });
  assert.equal(other.status, 200);
  assert.equal(stores[STORE_A]!.paymentSettings.abandonedCartEmail, true, 'a change of another message field leaves the switch alone');

  const off = await save({ messages: { abandonedCartEmail: false } });
  assert.equal(((await off.json()) as { settings: any }).settings.messages.abandonedCartEmail, false);
  assert.equal(stores[STORE_A]!.paymentSettings.abandonedCartEmail, false);
});

test('SB-6 (bug 11): the moment the switch goes from off to on is recorded, only on that transition, and never shown to the seller', async () => {
  const before = Date.now();
  const on = await save({ messages: { abandonedCartEmail: true } });
  const body = (await on.json()) as { settings: any };
  const since = stores[STORE_A]!.paymentSettings.abandonedCartEmailSince as Date;
  assert.ok(since instanceof Date && since.getTime() >= before && since.getTime() <= Date.now(), 'off -> on records the moment');
  assert.equal(JSON.stringify(body).includes('abandonedCartEmailSince'), false, 'the answer holds only the switch');
  assert.deepEqual(Object.keys(body.settings.messages).sort(), ['abandonedCartEmail', 'emailFooter', 'whatsappTemplate']);

  await new Promise((resolve) => setTimeout(resolve, 5));
  await save({ messages: { abandonedCartEmail: true } });
  assert.equal((stores[STORE_A]!.paymentSettings.abandonedCartEmailSince as Date).getTime(), since.getTime(), 'saving "on" again keeps the moment');
  await save({ messages: { emailFooter: 'Questions?' } });
  assert.equal((stores[STORE_A]!.paymentSettings.abandonedCartEmailSince as Date).getTime(), since.getTime(), 'another message field leaves it alone');

  await save({ messages: { abandonedCartEmail: false } });
  assert.equal(stores[STORE_A]!.paymentSettings.abandonedCartEmail, false);
  await new Promise((resolve) => setTimeout(resolve, 5));
  await save({ messages: { abandonedCartEmail: true } });
  assert.ok((stores[STORE_A]!.paymentSettings.abandonedCartEmailSince as Date).getTime() > since.getTime(), 'on again after off: a new moment');
});

test('the switch must be a boolean, and only the owner can change it', async () => {
  assert.equal((await save({ messages: { abandonedCartEmail: 'yes' } })).status, 400);
  assert.equal((await save({ messages: { abandonedCartEmail: 1 } })).status, 400);
  assert.equal((await save({ messages: { abandonedCartEmail: true } }, tokenB)).status, 403);
  assert.equal((await save({ messages: { abandonedCartEmail: true } }, tokenAdmin)).status, 403);
  assert.equal(stores[STORE_A]!.paymentSettings.abandonedCartEmail, undefined);
});


// ---------------------------------------------------------------------------------------------------------------------
// Sprint 5 (D-107, SB-1 follow-up): COD cannot go off while card is not available

test('Sprint 5: COD cannot go off while card is not available: 422 NO_USABLE_PAYMENT_METHOD on payments, and nothing is written', async () => {
  stores[STORE_A]!.storefront.activeTheme = 'stiletto';
  const stripe = { STRIPE_SECRET_KEY: 'sk_test_stub', STRIPE_ORDER_WEBHOOK_SECRET: 'whsec_stub' };
  // Platform switch off (the default), the switch on without Stripe, and Stripe keys without the switch: card is not available in any of them.
  for (const env of [{}, { CARD_CHECKOUT_ENABLED: 'true' }, { ...stripe }, { ...stripe, CARD_CHECKOUT_ENABLED: 'false' }]) {
    await withCardEnv(env, async () => {
      for (const payments of [{ codEnabled: false, cardEnabled: true }, { codEnabled: false }]) {
        const res = await save({ payments });
        assert.equal(res.status, 422, JSON.stringify(env) + JSON.stringify(payments));
        const body = (await res.json()) as Body;
        assert.equal(body.code, 'NO_USABLE_PAYMENT_METHOD');
        assert.equal(body.field, 'payments');
        assert.match(body.errors?.[0]?.message ?? '', /Cash on delivery has to stay on/);
      }
    });
  }
  assert.deepEqual(stores[STORE_A]!.paymentSettings, {}, 'nothing was written');
  assert.equal(audits.length, 0);
});

test('Sprint 5: COD may go off when card is available, and COD only is always fine', async () => {
  stores[STORE_A]!.storefront.activeTheme = 'stiletto';
  await withCardEnv({}, async () => {
    assert.equal((await save({ payments: { codEnabled: true, cardEnabled: false } })).status, 200);
    assert.equal((await save({ payments: { codEnabled: true, cardEnabled: true } })).status, 200);
  });
  await withCardEnv(CARD_ON, async () => {
    assert.equal((await save({ payments: { codEnabled: false, cardEnabled: true } })).status, 200);
    assert.equal(stores[STORE_A]!.paymentSettings.codEnabled, false);
  });
});

test('Sprint 5: the old "keep one method on" 400 stays first, then the card-not-available 422 (Sprint 7: the fallback theme, Stiletto, takes card, so no theme rule applies)', async () => {
  await withCardEnv({}, async () => {
    const both = await save({ payments: { codEnabled: false, cardEnabled: false } });
    assert.equal(both.status, 400);
    assert.equal(await fieldOf(both), 'payments.codEnabled');
    const noCard = await save({ payments: { codEnabled: false, cardEnabled: true } });
    assert.equal(noCard.status, 422);
    assert.equal(((await noCard.json()) as Body).code, 'NO_USABLE_PAYMENT_METHOD');
  });
});

test('Sprint 5: the rule judges a payments change only: a store already without a usable method can still save its profile', async () => {
  stores[STORE_A]!.paymentSettings = { codEnabled: false, cardEnabled: true };
  stores[STORE_A]!.storefront.activeTheme = 'stiletto';
  await withCardEnv({}, async () => {
    assert.equal((await save({ profile: { city: 'Lahore' } })).status, 200);
    assert.equal((await save({ payments: { codEnabled: true } })).status, 200);
  });
});
