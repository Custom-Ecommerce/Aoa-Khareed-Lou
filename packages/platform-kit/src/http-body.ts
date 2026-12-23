/**
 * S13-B2 (CO-44): the one JSON request-body reader. It only READS: every caller keeps its own answer (status, code,
 * message, field and envelope) by mapping the failure reason itself, because those answers are public and differ on
 * purpose between the dashboard, the admin, the storefront and the mobile API.
 *
 * Two ways of reading, exactly as the old copies did:
 *   - no cap:   `request.json()`; any read or parse failure is `invalid_json` (an empty body included).
 *   - a cap:    `request.text()`, the cap counted in characters of the text (as every capped copy did), optionally after
 *               refusing a larger declared `content-length`; then `JSON.parse`. A failure to read the text is thrown to
 *               the caller, unless `readErrorAsEmpty` (the contact forms) turns it into an empty body.
 */

export type JsonBodyFailure = 'too_large' | 'invalid_json' | 'not_object';

export type JsonBodyResult = { ok: true; value: unknown } | { ok: false; reason: JsonBodyFailure };

export interface JsonBodyOptions {
  /** A cap on the body text, in characters. Absent: no cap, and the body is read with request.json(). */
  maxChars?: number;
  /** With a cap: refuse first when the content-length header already declares more than the cap. */
  checkContentLength?: boolean;
  /** With a cap: a failure to read the text counts as an empty body (so `invalid_json`) instead of being thrown. */
  readErrorAsEmpty?: boolean;
  /** Refuse null, an array or any value that is not an object (`not_object`). */
  requireObject?: boolean;
}

/** The parts of a Request the reader uses, so a NextRequest, a Request or a test stand-in all fit. */
export interface JsonBodySource {
  json(): Promise<unknown>;
  text(): Promise<string>;
  readonly headers: { get(name: string): string | null };
}

const fail = (reason: JsonBodyFailure): JsonBodyResult => ({ ok: false, reason });

export async function readRequestJson(request: JsonBodySource, options: JsonBodyOptions = {}): Promise<JsonBodyResult> {
  const { maxChars } = options;
  let value: unknown;
  if (maxChars === undefined) {
    try {
      value = await request.json();
    } catch {
      return fail('invalid_json');
    }
  } else {
    if (options.checkContentLength) {
      const declared = Number.parseInt(request.headers.get('content-length') ?? '', 10);
      if (Number.isFinite(declared) && declared > maxChars) return fail('too_large');
    }
    const text = options.readErrorAsEmpty ? await request.text().catch(() => '') : await request.text();
    if (text.length > maxChars) return fail('too_large');
    try {
      value = JSON.parse(text);
    } catch {
      return fail('invalid_json');
    }
  }
  if (options.requireObject && (value === null || typeof value !== 'object' || Array.isArray(value))) return fail('not_object');
  return { ok: true, value };
}
