import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TEMPLATES, TEMPLATE_NAMES } from '../src/index';
import { buildTemplatesGolden } from './support/templates-golden';

// S13-B3: every template rendered with fixed input must match the committed fixture byte for byte (subject, text, html, whatsapp),
// so moving the templates between files cannot change any email or WhatsApp text.

const fixture = JSON.parse(readFileSync(new URL('./fixtures/templates.golden.json', import.meta.url), 'utf8')) as Record<string, unknown>;

test('every template renders exactly as the golden fixture', () => {
  const now = JSON.parse(JSON.stringify(buildTemplatesGolden())) as Record<string, unknown>;
  assert.deepEqual(now.rendered, fixture.rendered);
  assert.equal(JSON.stringify(now), JSON.stringify(fixture));
});

test('the TEMPLATES keys keep their current order (visible through Object.keys)', () => {
  assert.deepEqual(Object.keys(TEMPLATES), fixture.templateKeys);
  assert.deepEqual([...TEMPLATE_NAMES], fixture.templateNames);
});
