// Store settings: PATCH. Split from test/store-settings.test.ts (S13-B3); the shared stubs, hooks and helpers are in ./support/store-settings-world.ts.
import { STORE_A, LOGO, FOREIGN_MEDIA, StoreModel, stores, audits, purges, tokenA, tokenB, tokenAdmin, settingsGET, chain, params, req, save, fieldOf, type Body, CARD_ON, withCardEnv } from './support/store-settings-world';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { settleRevalidations } from '../src/lib/revalidate';

// ------------------------------------------------------------------------------------------------------- PATCH

test('a save is stored, read back in the settings shape, and purges the storefront exactly once', async () => {
  const res = await save({
    profile: { name: '  Zara   Lawn House ', contactPhone: '0300 1234567', city: 'Lahore', description: 'Lawn and chiffon.\nNew stock weekly.' },
    delivery: { defaultRate: 200, freeOver: 5000, cityRates: [{ city: 'karachi', rate: 300 }], estimate: '2 to 4 days' },
    branding: { logo: LOGO },
    social: { instagram: 'https://www.instagram.com/zaralawn' },
  });
  assert.equal(res.status, 200);
  const { settings } = (await res.json()) as { settings: any };
  assert.equal(settings.profile.name, 'Zara Lawn House');
  assert.equal(settings.profile.contactPhone, '+923001234567');
  assert.deepEqual(settings.delivery, { defaultRate: 200, freeOver: 5000, cityRates: [{ city: 'Karachi', rate: 300 }], estimate: '2 to 4 days' });
  assert.deepEqual(settings.branding.logo, { id: LOGO, url: 'https://res.cloudinary.com/x/logo.png' });
  assert.equal(settings.social.instagram, 'https://www.instagram.com/zaralawn');
  assert.equal(stores[STORE_A]!.storefront.deliveryRate, 200);
  assert.equal(stores[STORE_A]!.slug, 'zara');

  await settleRevalidations();
  assert.equal(purges.filter((url) => url.includes('/api/revalidate')).length, 1);
  assert.equal(audits[0]!.action, 'store.settings');

  const read = await settingsGET(req(STORE_A, tokenA, undefined, 'GET'), params(STORE_A));
  assert.deepEqual(((await read.json()) as { settings: any }).settings.delivery, settings.delivery);
});

test('invalid input is a 400 that names the field; HTML is refused', async () => {
  assert.equal(await fieldOf(await save({ delivery: { defaultRate: -1 } })), 'delivery.defaultRate');
  assert.equal(await fieldOf(await save({ delivery: { defaultRate: 99.5 } })), 'delivery.defaultRate');
  assert.equal(await fieldOf(await save({ profile: { contactPhone: '12345' } })), 'profile.contactPhone');
  assert.equal(await fieldOf(await save({ profile: { description: '<script>x</script>' } })), 'profile.description');
  assert.equal(await fieldOf(await save({ delivery: { cityRates: [{ city: 'Atlantis', rate: 100 }] } })), 'delivery.cityRates.0.city');
  assert.equal(await fieldOf(await save({ social: { facebook: 'http://evil.example.com' } })), 'social.facebook');
  assert.equal(stores[STORE_A]!.storefront.deliveryRate, 250, 'nothing was written');
});

test('the slug cannot change: sending it is a 400 naming "slug"', async () => {
  const res = await save({ slug: 'new-slug', profile: { name: 'Zara' } });
  assert.equal(res.status, 400);
  assert.equal(await fieldOf(res), 'slug');
  assert.equal(stores[STORE_A]!.slug, 'zara');
});

test('an admin session and Seller B are refused, and the store is unchanged', async () => {
  assert.equal((await save({ profile: { name: 'Taken over' } }, tokenAdmin)).status, 403);
  assert.equal((await save({ profile: { name: 'Taken over' } }, tokenB)).status, 403);
  assert.equal(stores[STORE_A]!.name, 'Zara Lawn');
  assert.equal((await settingsGET(req(STORE_A, tokenB, undefined, 'GET'), params(STORE_A))).status, 403);
});

test('the last payment method cannot be switched off', async () => {
  assert.equal(await fieldOf(await save({ payments: { codEnabled: false, cardEnabled: false } })), 'payments.codEnabled');
  stores[STORE_A]!.paymentSettings = { cardEnabled: false };
  const res = await save({ payments: { codEnabled: false } });
  assert.equal(res.status, 400);
  assert.equal(await fieldOf(res), 'payments.codEnabled');
  // Card only needs a theme with card checkout (SB-11); the default theme has none, so this store uses Stiletto. Sprint 5: and card has to be
  // available on the platform (the switch and Stripe), or COD cannot go off at all (see the NO_USABLE_PAYMENT_METHOD tests below).
  stores[STORE_A]!.storefront.activeTheme = 'stiletto';
  await withCardEnv(CARD_ON, async () => assert.equal((await save({ payments: { cardEnabled: true, codEnabled: false } })).status, 200));
});

test('Sprint 7 (D-115), S11-B1: a store with no theme, or on a removed theme, renders Stiletto, so COD may go off while card is available (no theme blocks card)', async () => {
  // STORE_A has no theme set: it renders with the fallback, Stiletto, which takes card.
  await withCardEnv(CARD_ON, async () => {
    const res = await save({ payments: { codEnabled: false, cardEnabled: true } });
    assert.equal(res.status, 200);
    assert.equal(stores[STORE_A]!.paymentSettings.codEnabled, false);
  });
  // A store still holding a removed theme (an unknown slug, S11-B1) renders Stiletto as well.
  stores[STORE_A]!.paymentSettings = {};
  stores[STORE_A]!.storefront.activeTheme = 'retired-theme';
  await withCardEnv(CARD_ON, async () => assert.equal((await save({ payments: { codEnabled: false, cardEnabled: true } })).status, 200));
});

test('SB-11: COD stays switchable and card can be added on any theme', async () => {
  assert.equal((await save({ payments: { codEnabled: true, cardEnabled: false } })).status, 200);
  assert.equal((await save({ payments: { codEnabled: true, cardEnabled: true } })).status, 200);
});

test('Sprint 7 (D-115): a switch to a coming soon or archived theme is refused 422 THEME_NOT_AVAILABLE (theme.activeTheme), and nothing is written', async () => {
  stores[STORE_A]!.storefront.activeTheme = 'stiletto';
  for (const slug of ['farooq', 'perfecto', 'minimal']) {
    const res = await save({ theme: { activeTheme: slug } });
    assert.equal(res.status, 422, slug);
    const body = (await res.json()) as Body;
    assert.equal(body.code, 'THEME_NOT_AVAILABLE', slug);
    assert.equal(body.field, 'theme.activeTheme', slug);
    assert.match(body.errors?.[0]?.message ?? '', /not available yet/, slug);
    assert.equal(stores[STORE_A]!.storefront.activeTheme, 'stiletto', 'the theme is unchanged');
  }
  assert.equal(audits.length, 0);
  // A slug nobody has heard of (also a removed theme, S11-B1) is still a 400 (the form is wrong, not the theme).
  const unknown = await save({ theme: { activeTheme: 'no-such-theme' } });
  assert.equal(unknown.status, 400);
  assert.equal(await fieldOf(unknown), 'theme.activeTheme');
  // The one available theme is accepted.
  assert.equal((await save({ theme: { activeTheme: 'stiletto' } })).status, 200);
});

test('S11-B9d1: Milli, Rang and Noor are connected: a store that chooses one renders it, with no notice', async () => {
  for (const slug of ['milli', 'rang', 'noor']) {
    stores[STORE_A]!.storefront.activeTheme = 'stiletto';
    const res = await save({ theme: { activeTheme: slug } });
    assert.equal(res.status, 200, slug);
    assert.equal(stores[STORE_A]!.storefront.activeTheme, slug);
    const { settings } = (await res.json()) as { settings: any };
    assert.equal(settings.theme.activeTheme, slug);
    assert.equal(settings.theme.unavailableTheme, null);
    assert.equal(settings.theme.supportsCardCheckout, false, 'card checkout is not flagged until it is tested');
  }
});

test('S11-B1: a store still on a removed theme can save its other settings, and its settings say it renders Stiletto', async () => {
  stores[STORE_A]!.storefront.activeTheme = 'retired-theme';
  stores[STORE_A]!.paymentSettings = { codEnabled: false, cardEnabled: true };
  assert.equal((await save({ delivery: { defaultRate: 100 } })).status, 200);
  assert.equal(stores[STORE_A]!.storefront.activeTheme, 'retired-theme', 'saving something else never rewrites the theme');
  const read = await settingsGET(req(STORE_A, tokenA, undefined, 'GET'), params(STORE_A));
  const { settings } = (await read.json()) as { settings: any };
  assert.equal(settings.theme.activeTheme, 'stiletto');
  assert.equal(settings.theme.unavailableTheme, 'retired-theme');
  assert.equal(settings.theme.supportsCardCheckout, true);
});

test('Sprint 7 (D-115): a coming soon or unknown theme reads as not available too; a store with no theme or a working one has no notice', async () => {
  for (const slug of ['farooq', 'no-such-theme']) {
    stores[STORE_A]!.storefront.activeTheme = slug;
    const { settings } = (await (await settingsGET(req(STORE_A, tokenA, undefined, 'GET'), params(STORE_A))).json()) as { settings: any };
    assert.equal(settings.theme.activeTheme, 'stiletto', slug);
    assert.equal(settings.theme.unavailableTheme, slug, slug);
  }
  delete stores[STORE_A]!.storefront.activeTheme;
  const none = (await (await settingsGET(req(STORE_A, tokenA, undefined, 'GET'), params(STORE_A))).json()) as { settings: any };
  assert.equal(none.settings.theme.activeTheme, 'stiletto');
  assert.equal(none.settings.theme.unavailableTheme, null);
  stores[STORE_A]!.storefront.activeTheme = 'stiletto';
  const ok = (await (await settingsGET(req(STORE_A, tokenA, undefined, 'GET'), params(STORE_A))).json()) as { settings: any };
  assert.equal(ok.settings.theme.unavailableTheme, null);
});

test('Sprint 7 (D-115, CO-81): GET /api/themes lists the choosable themes (S11-B9d1: all four connected), preview image and card flag; nothing is premium or locked (S11-B1)', async () => {
  const list = await (await import('../src/app/api/themes/route')).GET(
    new NextRequest('http://seller.test/api/themes', { headers: { authorization: 'Bearer ' + tokenA } }),
  );
  assert.equal(list.status, 200);
  const { themes } = (await list.json()) as { themes: Array<{ slug: string; name: string; previewImage: string | null; supportsCardCheckout: boolean; isDefaultForNewStores: boolean }> };
  assert.deepEqual(themes.map((t) => t.slug), ['stiletto', 'milli', 'rang', 'noor']);
  assert.deepEqual((themes as unknown as Array<{ connected: boolean }>).map((t) => t.connected), [true, true, true, true]);
  for (const theme of themes as unknown as Array<{ bestFor: { niches: string[]; summary: string } }>) assert.ok(theme.bestFor.niches.length > 0 && theme.bestFor.summary !== '');
  assert.deepEqual(themes.slice(1).map((t) => t.supportsCardCheckout), [false, false, false]);
  assert.equal(themes[0]!.name, 'Stiletto');
  assert.equal(themes[0]!.supportsCardCheckout, true);
  assert.equal(themes[0]!.isDefaultForNewStores, true);
  assert.equal(themes[0]!.previewImage, 'https://ourplatform.pk/theme-previews/stiletto.svg');
  for (const hidden of ['farooq', 'perfecto', 'minimal']) assert.ok(!themes.some((t) => t.slug === hidden), hidden);
  for (const theme of themes as Array<Record<string, unknown>>) assert.equal('locked' in theme || 'premium' in theme, false, 'S11-B1: no plan lock on any theme');
});

test('Sprint 7 (CO-81): the preview image falls back to its plain path without a usable STOREFRONT_URL, and a theme without one has null', async () => {
  const { previewImageUrl } = await import('../src/lib/theme-preview');
  assert.equal(previewImageUrl('/theme-previews/stiletto.svg', 'https://ourplatform.pk'), 'https://ourplatform.pk/theme-previews/stiletto.svg');
  assert.equal(previewImageUrl('/theme-previews/stiletto.svg', 'http://localhost:3000'), 'http://localhost:3000/theme-previews/stiletto.svg');
  assert.equal(previewImageUrl('/theme-previews/stiletto.svg', undefined), '/theme-previews/stiletto.svg');
  assert.equal(previewImageUrl('/theme-previews/stiletto.svg', 'not a url'), '/theme-previews/stiletto.svg');
  assert.equal(previewImageUrl(undefined, 'https://ourplatform.pk'), null);
  assert.equal(previewImageUrl('', 'https://ourplatform.pk'), null);
});

test('Sprint 7 (CO-81): the Stiletto preview file exists in the storefront public folder and is a plain SVG (no script, no outside link)', async () => {
  const { readFileSync } = await import('node:fs');
  const { fileURLToPath } = await import('node:url');
  const file = fileURLToPath(new URL('../../../storefront/public/theme-previews/stiletto.svg', import.meta.url));
  const svg = readFileSync(file, 'utf8');
  assert.match(svg, /^<svg\b/);
  assert.doesNotMatch(svg, /<script|href=|xlink:|on[a-z]+=/i);
});

test('payout details are shown masked and audited without the account number', async () => {
  const res = await save({ payout: { method: 'bank', accountTitle: 'Zara Lawn', accountNumber: 'PK36 SCBL 0000 0011 2345 6702', bankName: 'Standard Chartered' } });
  assert.equal(res.status, 200);
  const { settings } = (await res.json()) as { settings: any };
  assert.equal(settings.payout.accountNumberMasked, '••••6702');
  assert.equal(JSON.stringify(settings).includes('SCBL0000001123456702'), false);
  assert.equal(JSON.stringify(audits).includes('SCBL'), false, 'the audit never holds the number');
  assert.deepEqual(audits[0]!.details.payout, { method: 'bank', last4: '6702' });
  assert.equal(await fieldOf(await save({ payout: { method: 'jazzcash', accountTitle: 'Zara', accountNumber: '12345678', bankName: null } })), 'payout.accountNumber');
  assert.equal(await fieldOf(await save({ payout: { method: 'bank', accountTitle: 'Zara', accountNumber: 'PK36SCBL0000001123456702' } })), 'payout.bankName');
});

test('a wallet payout can be sent without a bank name (found by the Sprint 4 verification)', async () => {
  const res = await save({ payout: { method: 'easypaisa', accountTitle: 'Zara', accountNumber: '03451234567' } });
  assert.equal(res.status, 200);
  const { settings } = (await res.json()) as { settings: any };
  assert.equal(settings.payout.method, 'easypaisa');
  assert.equal(settings.payout.bankName, null);
  assert.equal(settings.payout.accountNumberMasked, '••••4567');
});

test('S11-B1 (owner decision 2026-11-28): a Free seller can pick any theme; a theme change never reads the plan', async () => {
  const { setPlanLoader } = await import('../src/lib/plan');
  setPlanLoader(async () => {
    throw new Error('a theme change must not read the plan');
  });
  try {
    stores[STORE_A]!.storefront.activeTheme = 'retired-theme';
    const { unwrapCjs } = await import('../src/lib/cjs');
    const themesNs = await import('@markaz/platform-kit/themes');
    const themes: typeof themesNs = unwrapCjs(themesNs);
    for (const theme of themes.listSellerThemes()) {
      const res = await save({ theme: { activeTheme: theme.slug } });
      assert.equal(res.status, 200, theme.slug);
      assert.equal(stores[STORE_A]!.storefront.activeTheme, theme.slug);
    }
  } finally {
    setPlanLoader(null);
  }
});

test('only an available theme can be chosen; media must belong to the store', async () => {
  const coming = await save({ theme: { activeTheme: 'farooq' } });
  assert.equal(coming.status, 422);
  assert.equal(await fieldOf(coming), 'theme.activeTheme');
  assert.equal((await save({ theme: { activeTheme: 'stiletto' } })).status, 200);
  assert.equal(stores[STORE_A]!.storefront.activeTheme, 'stiletto');
  assert.equal(await fieldOf(await save({ branding: { banner: FOREIGN_MEDIA } })), 'branding.banner');
});

test('a save on a stale copy loses with 409 and writes nothing', async () => {
  const realFind = StoreModel.findOne;
  StoreModel.findOne = (filter: any) => chain(async () => ({ ...(await realFind(filter).lean()), updatedAt: new Date(0) }));
  const res = await save({ profile: { name: 'Lost race' } });
  assert.equal(res.status, 409);
  assert.equal(stores[STORE_A]!.name, 'Zara Lawn');
});
