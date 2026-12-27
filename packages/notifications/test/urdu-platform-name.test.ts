import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TEMPLATES, renderTemplate } from '../src/index';

/** The old product name in Urdu letters, in the spellings the templates once used. The brand guard reads Latin letters only. */
const OLD_NAME_URDU = /مارکا?زیفائی|مارکیزیفائی|مرکزیفائی/;

test('BUG-S16-068: no template writes the old product name in Urdu letters', () => {
  for (const [name, template] of Object.entries(TEMPLATES)) assert.equal(OLD_NAME_URDU.test(JSON.stringify(template)), false, name);
});

test('BUG-S16-068: the Urdu half of the support answer and of the removed-member email gives the platform name', () => {
  const vars = { customerName: 'Nadia', ticketSubject: 'Payout', replyText: 'Hello', dashboardLink: 'https://x.test/t', storeName: 'Nadia Crafts', memberName: 'Sana' };
  for (const name of ['ticket_admin_reply', 'staff_access_removed'] as const) {
    const usual = renderTemplate(name, vars as never).text.split('\n---\n')[1]!;
    assert.ok(usual.includes('AoaKhareedLou'), name);
    const own = renderTemplate(name, { ...vars, platformName: 'Own Name' } as never).text.split('\n---\n')[1]!;
    assert.ok(own.includes('Own Name') && !own.includes('AoaKhareedLou'), name);
  }
});
