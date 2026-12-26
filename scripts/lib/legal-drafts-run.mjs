// Sprint 17, batch B8 (D-144, decision 7): the logic of scripts/site-content/import-legal-drafts.mjs, with the files, the database and the audit write passed in, so a
// test runs it without any of them. Tested by apps/admin/backend/test/legal-drafts-import.test.ts.
//
// It only ever makes DRAFTS: nothing here writes a published copy or a version row, so the marketing site keeps saying "not published yet". A section that already holds
// anything (a draft, a published copy, or a revision above 0) is left exactly as it is.
import { planSeed } from './site-content-seed-run.mjs';

/** The four files in docs/legal and the section each one belongs to. */
export const LEGAL_DRAFT_FILES = Object.freeze({
  'legal-terms': 'DRAFT_terms.md',
  'legal-privacy': 'DRAFT_privacy.md',
  'legal-refunds': 'DRAFT_refunds.md',
  'legal-cookies': 'DRAFT_cookies.md',
});

export const DRAFT_NOTICE = /^DRAFT written by Claude on \d{4}-\d{2}-\d{2}\. Not legal advice\. Must be reviewed by a lawyer and approved by the owner before publishing\.$/;

/** Left empty on purpose: the owner sets them after the review, and the console refuses to publish a legal document without them. */
export const OWNER_FIELDS = Object.freeze(['effectiveDate', 'version']);

/** The problems of a text, without the two fields that are the owner's. */
export const draftProblems = (issues) => issues.filter((issue) => !OWNER_FIELDS.includes(issue.path)).map((issue) => issue.path + ': ' + issue.message);

/**
 * One file as the content of a legal section: line 1 is the draft notice, the "# " line is the title, the rest is the text. The notice stays the first paragraph of the
 * text, so whoever opens the draft in the console sees it; the owner deletes it before publishing. Throws when the notice or the title is missing.
 */
export function legalDraftContent(markdown) {
  const lines = markdown.replace(/\r\n?/g, '\n').trim().split('\n');
  const notice = lines[0].trim();
  if (!DRAFT_NOTICE.test(notice)) throw new Error('the first line is not the draft notice');
  const at = lines.findIndex((line) => line.startsWith('# '));
  if (at === -1) throw new Error('there is no "# " title line');
  const body = lines.slice(at + 1).join('\n').trim();
  if (body === '') throw new Error('there is no text');
  return { title: { en: lines[at].slice(2).trim(), ur: '' }, body: { en: notice + '\n\n' + body, ur: '' }, effectiveDate: '', version: '' };
}

/** The placeholders the owner still has to fill in, such as [COMPANY NAME], each once. */
export const placeholdersOf = (text) => [...new Set(text.match(/\[[A-Z][^\]]*\]/g) ?? [])];

const isDuplicateKey = (err) => typeof err === 'object' && err !== null && err.code === 11000;

/**
 * `deps` = { sections: { key: content }, validate(key, content) -> string[] problems, load(keys) -> { key: doc|null }, createSection(doc), fillSection(key, fields) -> boolean,
 * undoSection(key, wasCreated), audit(key, details) }. With apply false only `load` is called. Returns { plan, written, skipped, failed, refused }.
 */
export async function runLegalImport({ apply, deps }) {
  const keys = Object.keys(deps.sections);
  const failed = keys.flatMap((key) => deps.validate(key, deps.sections[key]).map((reason) => ({ key, reason })));
  if (failed.length > 0) return { plan: { create: [], fill: [], skip: [] }, written: [], skipped: [], failed, refused: true };

  const plan = planSeed(await deps.load(keys), deps.sections);
  const result = { plan, written: [], skipped: [...plan.skip], failed: [], refused: false };
  if (!apply) return result;

  for (const key of [...plan.create, ...plan.fill]) {
    const isNew = plan.create.includes(key);
    const fields = { draft: deps.sections[key], published: null, revision: 1, publishedVersion: 0, updatedBy: null };
    try {
      if (isNew) await deps.createSection({ key, ...fields });
      else if (!(await deps.fillSection(key, fields))) {
        result.skipped.push({ key, reason: 'changed while the import ran' });
        continue;
      }
    } catch (err) {
      if (isDuplicateKey(err)) result.skipped.push({ key, reason: 'created by someone else while the import ran' });
      else result.failed.push({ key, reason: err instanceof Error ? err.name : 'error' });
      continue;
    }
    try {
      await deps.audit(key, { revision: 1, source: 'legal-drafts' });
      result.written.push(key);
    } catch {
      const undone = await deps.undoSection(key, isNew).then(() => true, () => false);
      result.failed.push({ key, reason: 'the audit entry could not be written' + (undone ? ', so the draft was not kept' : ', and the draft could not be taken back: check this section') });
    }
  }
  return result;
}
