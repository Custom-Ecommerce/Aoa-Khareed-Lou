import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderTemplate } from '../src/index';

const base = { appName: 'AoaKhareedLou', customerName: 'Ayesha', actionLink: 'http://localhost:3002/x?token=t1' };

test('BUG-S16-008: the Urdu half of an email gives the time a link lives in Urdu, the English half in English', () => {
  for (const [validFor, urdu] of [['30 minutes', '30 منٹ'], ['24 hours', '24 گھنٹے'], ['7 days', '7 دن'], ['1 hour', '1 گھنٹے']] as const) {
    const { text, html } = renderTemplate('password_reset', { ...base, validFor });
    const [en, ur] = text.split('\n---\n');
    assert.ok(en!.includes('for ' + validFor), validFor);
    assert.ok(ur!.includes(urdu + ' تک'), validFor);
    assert.equal(ur!.includes(validFor), false, validFor);
    assert.ok(html.includes(urdu));
  }
});

test('BUG-S16-008: a time in another form is left as it was given', () => {
  const { text } = renderTemplate('password_reset', { ...base, validFor: 'a short while' });
  assert.ok(text.split('\n---\n')[1]!.includes('a short while'));
});
