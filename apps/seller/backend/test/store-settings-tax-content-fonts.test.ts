// Store settings: store tax (S8-B1), storefront content and the phone hero (S11-B9a), the font pairing (S15 phase 10). Split from test/store-settings.test.ts (S13-B3); the shared stubs, hooks and helpers are in ./support/store-settings-world.ts.
import { STORE_A, STORE_B, LOGO, FOREIGN_MEDIA, T0, StoreModel, MediaModel, stores, audits, purges, tokenB, tokenAdmin, patch, chain, params, save, fieldOf, readSettings } from './support/store-settings-world';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { settleRevalidations } from '../src/lib/revalidate';

// ------------------------------------------------------------------------------------------- Sprint 8 (S8-B1, D-118): store tax

test('S8-B1 a store that never saved tax reads the defaults: off, 0%, exclusive, "Tax"', async () => {
  assert.deepEqual((await readSettings()).tax, { enabled: false, ratePercent: 0, mode: 'exclusive', label: 'Tax' });
});

test('S8-B1 a tax save is stored under storefront.tax, read back with the defaults, audited and purges the storefront once', async () => {
  const res = await save({ tax: { enabled: true, ratePercent: 17.5, mode: 'inclusive', label: '  GST  ' } });
  assert.equal(res.status, 200);
  const { settings } = (await res.json()) as { settings: any };
  assert.deepEqual(settings.tax, { enabled: true, ratePercent: 17.5, mode: 'inclusive', label: 'GST' });
  assert.deepEqual(stores[STORE_A]!.storefront.tax, { enabled: true, ratePercent: 17.5, mode: 'inclusive', label: 'GST' });
  assert.equal(stores[STORE_A]!.storefront.deliveryRate, 250, 'the rest of the storefront is untouched');
  assert.equal(stores[STORE_A]!.slug, 'zara');
  await settleRevalidations();
  assert.equal(purges.filter((url) => url.includes('/api/revalidate')).length, 1);
  assert.equal(audits.at(-1)!.action, 'store.settings');
  assert.deepEqual(audits.at(-1)!.details.groups, ['tax']);
  assert.deepEqual(audits.at(-1)!.details.fields, ['storefront']);
  assert.deepEqual((await readSettings()).tax, settings.tax);
});

test('S8-B1 a second save changes only the fields it names; turning tax off keeps the rate', async () => {
  await save({ tax: { enabled: true, ratePercent: 17, label: 'Tax' } });
  await save({ tax: { mode: 'inclusive' } });
  assert.deepEqual(stores[STORE_A]!.storefront.tax, { enabled: true, ratePercent: 17, label: 'Tax', mode: 'inclusive' });
  await save({ tax: { enabled: false } });
  assert.deepEqual((await readSettings()).tax, { enabled: false, ratePercent: 17, mode: 'inclusive', label: 'Tax' });
});

test('S8-B1 the rate accepts 0, 0.01, 17, 17.5 and 100 and nothing else', async () => {
  for (const rate of [0, 0.01, 17, 17.5, 17.55, 100]) {
    const res = await save({ tax: { enabled: true, ratePercent: rate } });
    assert.equal(res.status, 200, String(rate));
    assert.equal(stores[STORE_A]!.storefront.tax.ratePercent, rate);
  }
});

test('S8-B1 an invalid tax value is a 400 naming the field and NEVER reaches the database', async () => {
  const attempts: Array<[Record<string, unknown>, string]> = [
    [{ enabled: true, ratePercent: 17.555 }, 'tax.ratePercent'],
    [{ enabled: true, ratePercent: 0.001 }, 'tax.ratePercent'],
    [{ enabled: true, ratePercent: -1 }, 'tax.ratePercent'],
    [{ enabled: true, ratePercent: -0.01 }, 'tax.ratePercent'],
    [{ enabled: true, ratePercent: 100.01 }, 'tax.ratePercent'],
    [{ enabled: true, ratePercent: 101 }, 'tax.ratePercent'],
    [{ enabled: true, ratePercent: '17' }, 'tax.ratePercent'],
    [{ enabled: true, ratePercent: null }, 'tax.ratePercent'],
    [{ enabled: 'yes', ratePercent: 17 }, 'tax.enabled'],
    [{ enabled: true, ratePercent: 17, mode: 'both' }, 'tax.mode'],
    [{ enabled: true, ratePercent: 17, label: '<b>Tax</b>' }, 'tax.label'],
    [{ enabled: true, ratePercent: 17, label: 'x'.repeat(21) }, 'tax.label'],
    [{ enabled: true, ratePercent: 17, label: '   ' }, 'tax.label'],
    [{ enabled: true, ratePercent: 17, label: 5 }, 'tax.label'],
    // Enabled with no valid rate: the store never saved one, so turning tax on alone is refused.
    [{ enabled: true }, 'tax.ratePercent'],
  ];
  let writes = 0;
  const original = StoreModel.findOneAndUpdate;
  StoreModel.findOneAndUpdate = (...args: unknown[]) => {
    writes += 1;
    return original(...args);
  };
  for (const [tax, field] of attempts) {
    const res = await save({ tax });
    assert.equal(res.status, 400, JSON.stringify(tax));
    assert.equal(await fieldOf(res), field, JSON.stringify(tax));
  }
  assert.equal(writes, 0, 'not one of them reached the database');
  assert.equal(stores[STORE_A]!.storefront.tax, undefined);
});

test('S8-B1 an unknown key of the group is a 400 and nothing is written', async () => {
  for (const key of ['rate', 'currency', 'perLine', 'inclusive', '__proto__x']) {
    const res = await save({ tax: { enabled: true, ratePercent: 17, [key]: 5 } });
    assert.equal(res.status, 400, key);
  }
  assert.equal(stores[STORE_A]!.storefront.tax, undefined);
});

test('S8-B1 turning tax on is allowed once the store has a rate, in a later save', async () => {
  assert.equal((await save({ tax: { ratePercent: 17 } })).status, 200);
  assert.equal(stores[STORE_A]!.storefront.tax.enabled, undefined);
  assert.equal((await save({ tax: { enabled: true } })).status, 200);
  assert.deepEqual((await readSettings()).tax, { enabled: true, ratePercent: 17, mode: 'exclusive', label: 'Tax' });
  // ...and the rate cannot be taken away while tax is on: no group value can make an enabled store without a rate.
  assert.equal((await save({ tax: { ratePercent: null } })).status, 400);
});

test('S8-B1 the save is a compare-and-set on the store revision: a change made in another tab is a 409 and nothing is written', async () => {
  const original = StoreModel.findOneAndUpdate;
  StoreModel.findOneAndUpdate = (filter: any, update: any, options: any) => {
    stores[STORE_A]!.updatedAt = new Date(T0.getTime() + 5000);
    return original(filter, update, options);
  };
  const res = await save({ tax: { enabled: true, ratePercent: 17 } });
  assert.equal(res.status, 409);
  assert.equal(stores[STORE_A]!.storefront.tax, undefined);
});

test('S8-B1 isolation: another seller cannot write this store tax, and an admin cannot either', async () => {
  const other = await save({ tax: { enabled: true, ratePercent: 17 } }, tokenB, STORE_A);
  assert.equal(other.status, 403);
  const admin = await save({ tax: { enabled: true, ratePercent: 17 } }, tokenAdmin, STORE_A);
  assert.equal(admin.status, 403);
  assert.equal(stores[STORE_A]!.storefront.tax, undefined);
  const own = await save({ tax: { enabled: true, ratePercent: 5 } }, tokenB, STORE_B);
  assert.equal(own.status, 200);
  assert.equal(stores[STORE_B]!.storefront.tax.ratePercent, 5);
  assert.equal(stores[STORE_A]!.storefront.tax, undefined, 'one store tax never lands in another');
});

test('S8-B1 a stored tax that is no longer valid (a hand-edited document) reads as off and as the defaults, never as the stored value', async () => {
  stores[STORE_A]!.storefront = { deliveryRate: 250, tax: { enabled: true, ratePercent: 'lots', mode: 'weird', label: '<b>x</b>' } };
  assert.deepEqual((await readSettings()).tax, { enabled: false, ratePercent: 0, mode: 'exclusive', label: 'Tax' });
  stores[STORE_A]!.storefront = { tax: { enabled: true, ratePercent: 17.555 } };
  assert.equal((await readSettings()).tax.enabled, false, 'three decimals is not a rate');
  stores[STORE_A]!.storefront = { tax: { enabled: true, ratePercent: 17, mode: 'inclusive' } };
  assert.deepEqual((await readSettings()).tax, { enabled: true, ratePercent: 17, mode: 'inclusive', label: 'Tax' });
});

// ------------------------------------------------------------------------------------------- S11-B9a (D-130): storefront content and the phone hero

const NO_CONTENT = { tagline: null, favicon: null, aboutTitle: null, aboutText: null, aboutImage: null, openingHours: null, footerNote: null };

test('S11-B9a a store that never saved any content reads empty fields; a save is trimmed, merged, audited and purges once', async () => {
  assert.deepEqual((await readSettings()).content, NO_CONTENT);
  const res = await save({ content: { tagline: '  Lawn   from Lahore ', openingHours: 'Mon to Sat, 11am to 8pm' } });
  assert.equal(res.status, 200);
  assert.deepEqual(stores[STORE_A]!.storefront.content, { tagline: 'Lawn from Lahore', openingHours: 'Mon to Sat, 11am to 8pm' });
  assert.equal(stores[STORE_A]!.storefront.deliveryRate, 250, 'the rest of the storefront stays');
  await settleRevalidations();
  assert.equal(purges.filter((url) => url.includes('/api/revalidate')).length, 1);
  assert.deepEqual(audits.at(-1)!.details.groups, ['content']);

  assert.equal((await save({ content: { aboutText: 'Line one\nLine two', tagline: '' } })).status, 200);
  const content = (await readSettings()).content;
  assert.equal(content.aboutText, 'Line one\nLine two');
  assert.equal(content.tagline, null, 'an empty text clears');
  assert.equal(content.openingHours, 'Mon to Sat, 11am to 8pm', 'a field not sent stays');
});

test('S11-B9a markup, an over-long text and an unknown field are a 400 naming the field, and nothing is written', async () => {
  for (const [content, field] of [
    [{ tagline: '<b>Sale</b>' }, 'content.tagline'],
    [{ aboutText: 'x'.repeat(2001) }, 'content.aboutText'],
    [{ footerNote: 'x'.repeat(201) }, 'content.footerNote'],
    [{ aboutImage: 'https://evil.test/a.png' }, 'content.aboutImage'],
  ] as const) {
    const res = await save({ content });
    assert.equal(res.status, 400, field);
    assert.equal(await fieldOf(res), field);
  }
  assert.equal((await save({ content: { css: 'body{}' } })).status, 400);
  assert.equal(stores[STORE_A]!.storefront.content, undefined);
});

test('S11-B9a content pictures and the phone hero must be the store own images, and the browser icon a large square PNG or WebP', async () => {
  for (const [body, field] of [
    [{ content: { aboutImage: FOREIGN_MEDIA } }, 'content.aboutImage'],
    [{ content: { favicon: FOREIGN_MEDIA } }, 'content.favicon'],
    [{ themeConfig: { heroImageMobile: FOREIGN_MEDIA } }, 'themeConfig.heroImageMobile'],
  ] as const) {
    const res = await save(body);
    assert.equal(res.status, 422, field);
    assert.equal(await fieldOf(res), field);
  }
  const found = MediaModel.findOne;
  for (const picture of [{ mimeType: 'image/jpeg', width: 512, height: 512 }, { mimeType: 'image/png', width: 512, height: 400 }, { mimeType: 'image/png', width: 120, height: 120 }, { mimeType: 'image/png' }]) {
    MediaModel.findOne = () => chain(() => picture);
    const res = await save({ content: { favicon: LOGO } });
    assert.equal(res.status, 422, JSON.stringify(picture));
    assert.equal(await fieldOf(res), 'content.favicon');
  }
  assert.equal(stores[STORE_A]!.storefront.content, undefined);
  MediaModel.findOne = () => chain(() => ({ mimeType: 'image/png', width: 512, height: 512, url: 'https://res.cloudinary.com/x/icon.png' }));
  assert.equal((await save({ content: { favicon: LOGO, aboutImage: LOGO }, themeConfig: { heroImageMobile: LOGO, showAbout: false } })).status, 200);
  const settings = await readSettings();
  assert.deepEqual(settings.content.favicon, { id: LOGO, url: 'https://res.cloudinary.com/x/icon.png' });
  assert.equal(settings.themeConfig.heroImageMobile.id, LOGO);
  assert.equal(settings.themeConfig.showAbout, false);
  MediaModel.findOne = found;
});

test('S11-B9a a stored content value that breaks its rule reads as not set', async () => {
  stores[STORE_A]!.storefront = { content: { tagline: '<script>x</script>', footerNote: 'Since 2019', aboutImage: 'nope', openingHours: 7 } };
  assert.deepEqual((await readSettings()).content, { ...NO_CONTENT, footerNote: 'Since 2019' });
});

// ------------------------------------------------------------------------------------------- S15 phase 10: the storefront font pairing

test('S15-P10 a store that never chose a font pairing reads default (the theme own fonts); a pairing the theme offers is saved, read back and audited with from and to', async () => {
  assert.equal((await readSettings()).themeConfig.fontPairing, 'default');
  const res = await save({ themeConfig: { fontPairing: 'oswald-inter' } });
  assert.equal(res.status, 200);
  assert.equal(((await res.json()) as { settings: any }).settings.themeConfig.fontPairing, 'oswald-inter');
  assert.deepEqual(stores[STORE_A]!.storefront.themeConfig, { fontPairing: 'oswald-inter' }, 'one optional field, nothing else written');
  assert.equal(audits.length, 1);
  assert.equal(audits[0]!.action, 'store.settings');
  assert.deepEqual(audits[0]!.details.groups, ['themeConfig']);
  assert.deepEqual(audits[0]!.details.fontPairing, { from: 'default', to: 'oswald-inter' });

  // "Use theme default" is a save of `default`, audited the other way round. A save that leaves the font alone says nothing about fonts.
  assert.equal((await save({ themeConfig: { fontPairing: 'default' } })).status, 200);
  assert.deepEqual(audits[1]!.details.fontPairing, { from: 'oswald-inter', to: 'default' });
  assert.equal((await save({ themeConfig: { heroTitle: 'Eid' } })).status, 200);
  assert.equal('fontPairing' in audits[2]!.details, false);
});

test('S15-P10 the whitelist is per theme: a pairing the store theme does not offer, an unknown id or a forged value is a 400 naming themeConfig.fontPairing and nothing is written', async () => {
  const attempts: unknown[] = ['archivo', 'lora-karla', 'comic-sans', 'oswald-inter;}body{display:none', '<script>', 42, null, { id: 'nunito' }];
  for (const fontPairing of attempts) {
    const res = await save({ themeConfig: { fontPairing } });
    assert.equal(res.status, 400, JSON.stringify(fontPairing));
    assert.equal(await fieldOf(res), 'themeConfig.fontPairing', JSON.stringify(fontPairing));
  }
  assert.equal(stores[STORE_A]!.storefront.themeConfig, undefined);
  assert.equal(audits.length, 0);
});

test('S15-P10 a theme chosen in the same save decides the whitelist; a theme switch keeps the saved pairing (the new theme draws its own fonts until the seller picks one of its pairings)', async () => {
  assert.equal((await save({ theme: { activeTheme: 'rang' }, themeConfig: { fontPairing: 'oswald-inter' } })).status, 400, 'Rang does not offer Oswald and Inter');
  assert.equal(stores[STORE_A]!.storefront.activeTheme, undefined, 'the refused save changed nothing, the theme included');
  assert.equal((await save({ theme: { activeTheme: 'rang' }, themeConfig: { fontPairing: 'archivo' } })).status, 200);
  assert.equal(stores[STORE_A]!.storefront.themeConfig.fontPairing, 'archivo');

  // Switch to Stiletto, which does not offer Archivo: the choice is kept, nothing is rewritten, and a later unrelated save is not refused for it.
  assert.equal((await save({ theme: { activeTheme: 'stiletto' } })).status, 200);
  assert.equal(stores[STORE_A]!.storefront.themeConfig.fontPairing, 'archivo');
  assert.equal((await save({ themeConfig: { heroTitle: 'New in' } })).status, 200);
  assert.equal((await readSettings()).themeConfig.fontPairing, 'archivo', 'the portal reads the saved choice and shows its notice');
  // Back on Rang the pairing is drawn again.
  assert.equal((await save({ theme: { activeTheme: 'rang' } })).status, 200);
  assert.equal(stores[STORE_A]!.storefront.themeConfig.fontPairing, 'archivo');
});

test('S15-P10 the font save is a compare-and-set on the store revision: a change made in another tab is a 409 and nothing is written', async () => {
  const original = StoreModel.findOneAndUpdate;
  StoreModel.findOneAndUpdate = (filter: any, update: any, options: any) => {
    stores[STORE_A]!.updatedAt = new Date(T0.getTime() + 5000);
    return original(filter, update, options);
  };
  const res = await save({ themeConfig: { fontPairing: 'cormorant-jost' } });
  assert.equal(res.status, 409);
  assert.equal(stores[STORE_A]!.storefront.themeConfig, undefined);
  assert.equal(audits.length, 0);
});

test('S15-P10 auth and ownership: no session is a 401, another seller and a platform admin are a 403 (an admin cannot override a store font), and one store font never lands in another', async () => {
  const anonymous = await patch(new NextRequest('http://seller.test/api/stores/' + STORE_A, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ themeConfig: { fontPairing: 'oswald-inter' } }) }), params(STORE_A));
  assert.equal(anonymous.status, 401);
  assert.equal((await save({ themeConfig: { fontPairing: 'oswald-inter' } }, tokenB, STORE_A)).status, 403);
  assert.equal((await save({ themeConfig: { fontPairing: 'oswald-inter' } }, tokenAdmin, STORE_A)).status, 403);
  assert.equal(stores[STORE_A]!.storefront.themeConfig, undefined);
  assert.equal((await save({ themeConfig: { fontPairing: 'dmserif-dmsans' } }, tokenB, STORE_B)).status, 200);
  assert.equal(stores[STORE_B]!.storefront.themeConfig.fontPairing, 'dmserif-dmsans');
  assert.equal(stores[STORE_A]!.storefront.themeConfig, undefined);
});

test('S15-P10 roles: the font is part of the look, so owner and manager may change it and staff and support may not (the themeConfig group needs settings.write)', async () => {
  const { sellerCan } = await import('@markaz/auth');
  const { settingsGroupCapabilities } = await import('@/lib/services');
  assert.deepEqual(settingsGroupCapabilities(['themeConfig']), ['settings.write']);
  assert.equal(sellerCan('owner', 'settings.write'), true);
  assert.equal(sellerCan('manager', 'settings.write'), true);
  assert.equal(sellerCan('staff', 'settings.write'), false);
  assert.equal(sellerCan('support', 'settings.write'), false);
});

test('S15-P10 a hand-edited stored pairing that is not a known id reads as default, never as the stored text', async () => {
  stores[STORE_A]!.storefront.themeConfig = { fontPairing: '"; } html { display: none', accentPreset: 'rose' };
  const config = (await readSettings()).themeConfig;
  assert.equal(config.fontPairing, 'default');
  assert.equal(config.accentPreset, 'rose', 'the other fields keep their stored values');
});
