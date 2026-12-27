#!/usr/bin/env node
// Sprint 17, batch B8 (D-144, decision 7). ONE-OFF, run by hand: puts the four legal drafts of docs/legal into "Site content" as UNPUBLISHED drafts, so the owner and a
// lawyer can read and change them in the admin console. It never publishes: only an owner can, in the console, after the review.
//
//   dry run (default): reads, prints what it would create and what it would leave alone, writes nothing
//   --apply            saves the drafts of the sections that have nothing yet
//   --i-know-this-is-real   needed for any database whose name does not contain "throwaway" (also for the dry run)
//
// A section that already has a draft, a published copy or any edit is left exactly as it is. The texts are checked with the publish rules first (the banned claims too); if
// one fails nothing is written. Run ensure-indexes first. Prints section names, lengths and the open placeholders, never a URI. Reads SELLER_MONGODB_URI, or MONGODB_URI.
//
//   pnpm --filter @markaz/contracts exec node --env-file=../../apps/seller/backend/.env --import tsx ../../scripts/site-content/import-legal-drafts.mjs
import { readFileSync } from 'node:fs';
import mongoose from 'mongoose';
// MUST stay above the db-schemas import (see ensure-indexes.mjs): a dry run creates no collection or index.
import { NO_AUTO_CONNECT_OPTIONS } from '../lib/mongoose-no-auto.mjs';
// Loaded for its side effect (it registers the models); see seed-site-content.mjs.
import '../../packages/db-schemas/src/index.ts';
import { writeAuditLog } from '../../packages/auth/src/services/audit.ts';
import { parseSiteContent, publishIssues } from '../../packages/contracts/src/site-content.ts';
import { targetDecision } from '../lib/ensure-indexes-plan.mjs';
import { LEGAL_DRAFT_FILES, draftProblems, legalDraftContent, placeholdersOf, runLegalImport } from '../lib/legal-drafts-run.mjs';

const SiteContent = mongoose.model('SiteContent');
const args = new Set(process.argv.slice(2));
const apply = args.has('--apply');

function databaseNameOf(uri) {
  const name = /^mongodb(?:\+srv)?:\/\/[^/]+\/([^?]*)/.exec(uri)?.[1] ?? '';
  try {
    return decodeURIComponent(name);
  } catch {
    return name;
  }
}

function fail(message) {
  console.error(message + ' Nothing was written.');
  process.exitCode = 1;
}

async function main() {
  const uri = ((process.env.SELLER_MONGODB_URI ?? '') || (process.env.MONGODB_URI ?? '')).trim();
  if (uri === '') return fail('SELLER_MONGODB_URI (or MONGODB_URI) is not set.');
  if (!targetDecision(databaseNameOf(uri), { apply, iKnowThisIsReal: args.has('--i-know-this-is-real') }).ok) return fail('The database name does not contain "throwaway". Add --i-know-this-is-real to run on it.');

  const sections = {};
  for (const [key, file] of Object.entries(LEGAL_DRAFT_FILES)) sections[key] = legalDraftContent(readFileSync(new URL('../../docs/legal/' + file, import.meta.url), 'utf8'));

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000, ...NO_AUTO_CONNECT_OPTIONS });
  try {
    const result = await runLegalImport({
      apply,
      deps: {
        sections,
        validate: (key, content) => {
          const parsed = parseSiteContent(key, content);
          return draftProblems(parsed.ok ? publishIssues(key, parsed.content, { imageHosts: [], themeSlugs: [] }) : parsed.issues);
        },
        load: async (keys) => {
          const rows = await SiteContent.find({ key: { $in: keys } }).lean();
          return Object.fromEntries(keys.map((key) => [key, rows.find((row) => row.key === key) ?? null]));
        },
        createSection: (doc) => SiteContent.create(doc),
        fillSection: async (key, fields) => (await SiteContent.updateOne({ key, revision: 0, draft: null, published: null }, { $set: fields })).matchedCount === 1,
        undoSection: (key, wasCreated) =>
          wasCreated ? SiteContent.deleteOne({ key, revision: 1, published: null, updatedBy: null }) : SiteContent.updateOne({ key, revision: 1, published: null }, { $set: { draft: null, revision: 0 } }),
        audit: (key, details) => writeAuditLog('site_content.import_draft', 'siteContent', key, 'legal-drafts-script', details),
      },
    });

    console.log((apply ? 'APPLY' : 'DRY RUN') + ' (writes nothing unless --apply; it never publishes)');
    if (result.refused) {
      for (const entry of result.failed) console.error('  REFUSED ' + entry.key + ': ' + entry.reason);
      return fail('  A text does not pass the publish rules.');
    }
    const planned = [...result.plan.create, ...result.plan.fill];
    for (const key of apply ? result.written : planned) {
      const text = sections[key].body.en;
      console.log('  ' + (apply ? 'saved draft ' : 'would save draft ') + key + ' (' + text.length + ' characters; to fill in: ' + placeholdersOf(text).length + ')');
    }
    for (const entry of result.skipped) console.log('  left alone ' + entry.key + ': ' + entry.reason);
    for (const entry of result.failed) console.error('  FAILED ' + entry.key + ': ' + entry.reason);
    console.log('  sections: ' + planned.length + ' to save, ' + result.skipped.length + ' left alone' + (apply ? ', ' + result.written.length + ' saved, ' + result.failed.length + ' failed' : ''));
    if (result.failed.length > 0) process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error('import-legal-drafts failed: ' + (err instanceof Error ? err.name + (err.name === 'Error' ? ': ' + err.message : '') : 'error'));
  process.exitCode = 1;
});
