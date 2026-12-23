import type { ZodType } from 'zod';
import { readRequestJson } from '@markaz/platform-kit/http-body';
import { HttpError } from '@/lib/http';

/**
 * S13-B2: the JSON body of a write checked against a strict contract, answered with the caller's own code. Shared by the
 * articles, pages and support routes, which had three identical copies. Every refusal is a 400 with that code:
 *   not JSON (or empty)  -> "Body must be JSON", field body
 *   an unknown key       -> "The field <key> cannot be set here.", field <key>
 *   anything else        -> the contract's message (or `fallbackMessage`), field = the first path segment, else body
 */
export async function parseCodedBody<T>(request: Request, schema: ZodType<T, unknown>, code: string, fallbackMessage: string): Promise<T> {
  const read = await readRequestJson(request);
  if (!read.ok) throw new HttpError(400, 'Body must be JSON', code, 'body');
  const parsed = schema.safeParse(read.value);
  if (parsed.success) return parsed.data;
  const issue = parsed.error.issues[0];
  if (issue?.code === 'unrecognized_keys') {
    const key = String(issue.keys[0] ?? 'body');
    throw new HttpError(400, 'The field ' + key + ' cannot be set here.', code, key);
  }
  throw new HttpError(400, issue?.message ?? fallbackMessage, code, String(issue?.path[0] ?? 'body'));
}
