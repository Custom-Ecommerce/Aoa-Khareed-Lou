import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
// @ts-expect-error plain .mjs script module without types; tests are not type-checked (tsconfig excludes test)
import * as runNs from '../../../../scripts/lib/legal-drafts-run.mjs';
import { LEGAL_SECTION_KEYS, parseSiteContent, publishIssues, sectionState } from '@markaz/contracts/site-content';

// Sprint 17 (D-144, decision 7): the four legal drafts and the script that puts them into Site content as UNPUBLISHED drafts. No database: it is passed in.

const run = ((runNs as { default?: unknown }).default ?? runNs) as {
  LEGAL_DRAFT_FILES: Record<string, string>;
  DRAFT_NOTICE: RegExp;
  legalDraftContent: (markdown: string) => { title: { en: string }; body: { en: string }; effectiveDate: string; version: string };
  draftProblems: (issues: Array<{ path: string; message: string }>) => string[];
  placeholdersOf: (text: string) => string[];
  runLegalImport: (input: { apply: boolean; deps: any }) => Promise<{ plan: { create: string[]; fill: string[] }; written: string[]; skipped: Array<{ key: string; reason: string }>; failed: Array<{ key: string; reason: string }>; refused: boolean }>;
};

const KEYS = [...LEGAL_SECTION_KEYS].sort();
const files = Object.fromEntries(Object.entries(run.LEGAL_DRAFT_FILES).map(([key, file]) => [key, readFileSync(join(process.cwd(), '..', '..', '..', 'docs', 'legal', file), 'utf8')]));
const sections = Object.fromEntries(Object.entries(files).map(([key, text]) => [key, run.legalDraftContent(text)]));

function world(docs: Array<Record<string, any>> = [], overrides: Record<string, unknown> = {}) {
  const store = { docs, writes: 0, audits: [] as string[] };
  const deps = {
    sections,
    validate: (key: string, content: unknown) => {
      const parsed = parseSiteContent(key as never, content);
      return run.draftProblems(parsed.ok ? publishIssues(key as never, parsed.content, { imageHosts: [], themeSlugs: [] }) : parsed.issues);
    },
    load: async (keys: string[]) => Object.fromEntries(keys.map((key) => [key, store.docs.find((doc) => doc.key === key) ?? null])),
    createSection: async (doc: Record<string, any>) => {
      store.writes += 1;
      store.docs.push({ ...doc });
    },
    fillSection: async (key: string, fields: Record<string, any>) => {
      const doc = store.docs.find((row) => row.key === key && row.revision === 0 && row.draft === null && row.published === null);
      if (doc === undefined) return false;
      store.writes += 1;
      Object.assign(doc, fields);
      return true;
    },
    undoSection: async (key: string, wasCreated: boolean) => {
      if (wasCreated) store.docs = store.docs.filter((row) => row.key !== key);
      else Object.assign(store.docs.find((row) => row.key === key)!, { draft: null, revision: 0 });
    },
    audit: async (key: string) => {
      store.audits.push(key);
    },
    ...overrides,
  };
  return { store, deps };
}

test('there is one draft per legal section; each starts with the draft notice and names what the owner must fill in', () => {
  assert.deepEqual(Object.keys(files).sort(), KEYS);
  for (const [key, text] of Object.entries(files)) {
    assert.match(text.split('\n')[0]!, run.DRAFT_NOTICE, key);
    for (const placeholder of ['[SUPPORT EMAIL]', '[COMPANY NAME]', '[ADDRESS]']) assert.ok(run.placeholdersOf(text).includes(placeholder), key + ' ' + placeholder);
  }
  assert.match(files['legal-terms']!, /law of Pakistan applies\. The courts of \[CITY\]/);
});

test('the texts fit the section, claim nothing the platform does not do, and keep the notice as their first paragraph', () => {
  const { deps } = world();
  for (const key of KEYS) {
    assert.deepEqual(deps.validate(key, sections[key]), [], key);
    assert.match(sections[key]!.body.en.split('\n\n')[0]!, run.DRAFT_NOTICE, key);
    assert.equal(sections[key]!.effectiveDate, '', key);
  }
});

test('a draft cannot be published by accident: the console still asks for the effective date and the version', () => {
  for (const key of KEYS) {
    const issues = publishIssues(key as never, sections[key] as never, { imageHosts: [], themeSlugs: [] });
    assert.deepEqual(issues.map((issue) => issue.path).sort(), ['effectiveDate', 'version'], key);
  }
});

test('a file without the notice, the title or a text is refused', () => {
  const notice = files['legal-terms']!.split('\n')[0]!;
  assert.throws(() => run.legalDraftContent('# Terms\n\nText'), /draft notice/);
  assert.throws(() => run.legalDraftContent(notice + '\n\nText'), /title/);
  assert.throws(() => run.legalDraftContent(notice + '\n\n# Terms\n'), /no text/);
});

test('DRY RUN: says what it would save and writes nothing at all', async () => {
  const { store, deps } = world();
  const result = await run.runLegalImport({ apply: false, deps });
  assert.deepEqual([...result.plan.create].sort(), KEYS);
  assert.deepEqual(result.written, []);
  assert.equal(store.writes, 0);
  assert.deepEqual(store.docs, []);
  assert.deepEqual(store.audits, []);
});

test('APPLY: four drafts, none published (the public route sends only the published copy); a second run changes nothing', async () => {
  const { store, deps } = world();
  const result = await run.runLegalImport({ apply: true, deps });
  assert.deepEqual([...result.written].sort(), KEYS);
  assert.deepEqual([...store.audits].sort(), KEYS);
  for (const doc of store.docs) {
    assert.equal(doc.published, null, doc.key);
    assert.equal(doc.publishedVersion, 0, doc.key);
    assert.equal(sectionState(doc.draft, doc.published), 'draft_changes', doc.key);
  }

  const before = JSON.stringify(store.docs);
  const second = await run.runLegalImport({ apply: true, deps });
  assert.deepEqual(second.written, []);
  assert.equal(second.skipped.length, KEYS.length);
  assert.equal(JSON.stringify(store.docs), before);
});

test('a section with a draft, a published copy or an edit is left alone; an empty one is completed', async () => {
  const mine = { body: { en: 'My text', ur: '' } };
  const { store, deps } = world([
    { key: 'legal-terms', draft: mine, published: null, revision: 1 },
    { key: 'legal-privacy', draft: null, published: mine, revision: 2 },
    { key: 'legal-refunds', draft: null, published: null, revision: 3 },
    { key: 'legal-cookies', draft: null, published: null, revision: 0 },
  ]);
  const before = JSON.stringify(store.docs.slice(0, 3));
  const result = await run.runLegalImport({ apply: true, deps });
  assert.deepEqual(result.written, ['legal-cookies']);
  assert.equal(JSON.stringify(store.docs.slice(0, 3)), before);
});

test('a text with a banned claim stops the run before any write; a failed audit entry takes the draft back', async () => {
  const bad = world([], { sections: { ...sections, 'legal-terms': { ...sections['legal-terms']!, body: { en: 'Pay with JazzCash', ur: '' } } } });
  const refused = await run.runLegalImport({ apply: true, deps: bad.deps });
  assert.equal(refused.refused, true);
  assert.equal(bad.store.writes, 0);

  const down = world([], {
    audit: async () => {
      throw new Error('audit down');
    },
  });
  const failed = await run.runLegalImport({ apply: true, deps: down.deps });
  assert.equal(failed.failed.length, KEYS.length);
  assert.deepEqual(failed.written, []);
  assert.deepEqual(down.store.docs, []);
});
