import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderTemplate } from '../src/index';

// Sprint 16 T12: the frame around every email.

const verify = () => renderTemplate('email_verify', { appName: 'AoaKhareedLou', storeName: 'Shop', customerName: 'Ayesha', validFor: '24 hours', actionLink: 'https://portal.example.test/verify-email?token=' + 'a'.repeat(64) } as never).html;

test('BUG-S16-103: a long link breaks, so an email is never wider than the phone', () => {
  const html = verify();
  assert.match(html, /<body style="[^"]*overflow-wrap:anywhere/);
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
});

test('BUG-S16-103: the email says its letters are UTF-8 (the Urdu half) and has a language and a title', () => {
  const html = verify();
  assert.match(html, /^<!doctype html><html lang="en"><head><meta charset="utf-8">/);
  const title = /<title>([^<]+)<\/title>/.exec(html)?.[1];
  assert.equal(title, 'AoaKhareedLou: confirm your email address');
});

test('BUG-S16-103: the title is escaped like the rest', () => {
  const html = renderTemplate('store_live', { storeName: '</title><b>x', storefrontLink: 'https://x.example.test', dashboardLink: 'https://x.example.test', actionLink: 'https://x.example.test' } as never).html;
  assert.ok(!html.includes('</title><b>'));
});
