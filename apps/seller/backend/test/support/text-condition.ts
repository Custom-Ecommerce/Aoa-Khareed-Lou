/**
 * The { $and: [{ field: { $type: 'string' } }] } that isText() (src/lib/is-text.ts) adds to a lookup, for the in-memory stand-ins of the tests:
 * true when every named field of the row is a text, as Mongo would say. Any other shape fails the test, so a new condition is never skipped silently.
 */
export function textConditionsHold(row: Record<string, unknown>, conditions: unknown): boolean {
  if (!Array.isArray(conditions)) throw new Error('unexpected $and in a test filter');
  return conditions.every((condition: Record<string, { $type?: unknown }>) =>
    Object.entries(condition).every(([field, wanted]) => {
      if (Object.keys(wanted).join() !== '$type' || wanted.$type !== 'string') throw new Error('unexpected $and in a test filter');
      return typeof row[field] === 'string';
    }),
  );
}
