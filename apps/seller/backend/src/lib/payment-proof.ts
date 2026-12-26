import { PAYMENT_PROOF_IMAGE_MAX_BYTES, PAYMENT_PROOF_REQUIRED, PAYMENT_PROOF_SIZE_MESSAGE, PAYMENT_PROOF_TYPE_MESSAGE, claimPaymentFieldsSchema, claimPaymentRequestSchema } from '@/lib/contracts';
import { parseAccountBody, readAccountBody } from '@/lib/account-support';
import { deleteAsset, readPrivateImage, uploadPrivateImage, type PrivateImage } from '@/lib/cloudinary';
import { HttpError } from '@/lib/http';

/**
 * Sprint 17 (D-144, decision 15): the proof of a plan payment as a picture. The file goes to the image store the product pictures use, but as a
 * PRIVATE file: its address opens nothing. The seller who sent it and the console read it through this backend, which checks who asks.
 */

export type ProofFormat = 'jpg' | 'png' | 'webp';
const CONTENT_TYPES: Record<ProofFormat, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** What the file really is, from its first bytes. The name and the browser's type are only labels. */
export function proofFormatOf(bytes: Buffer): ProofFormat | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg';
  if (bytes.subarray(0, 8).equals(PNG_SIGNATURE)) return 'png';
  if (bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;
}

const refuse = (status: number, message: string, code: string): HttpError => new HttpError(status, message, code, 'proof');
const tooLarge = (): HttpError => refuse(413, PAYMENT_PROOF_SIZE_MESSAGE, 'PROOF_TOO_LARGE');

/** Room for the text fields and the boundaries of the form. */
const FORM_OVERHEAD_BYTES = 64 * 1024;

export interface ClaimRequest {
  paymentId: string;
  method: string;
  reference: string;
  proofUrl?: string | null;
  proofFile?: Blob;
}

/** The body of "I paid": JSON with a link, or a form with the picture (field "proof") and optionally the link. One of the two is required. */
export async function readClaimRequest(request: Request): Promise<ClaimRequest> {
  if (!(request.headers.get('content-type') ?? '').toLowerCase().startsWith('multipart/form-data')) return readAccountBody(request, claimPaymentRequestSchema);

  if (Number(request.headers.get('content-length') ?? 0) > PAYMENT_PROOF_IMAGE_MAX_BYTES + FORM_OVERHEAD_BYTES) throw tooLarge();
  const form = await request.formData().catch(() => null);
  if (form === null) throw refuse(400, 'The picture could not be received. Please try again.', 'PROOF_INVALID');

  const files = form.getAll('proof');
  if (files.length > 1) throw refuse(400, 'Send one picture.', 'PROOF_INVALID');
  const fields: Record<string, unknown> = {};
  for (const [name, value] of form.entries()) if (name !== 'proof' && !(name === 'proofUrl' && value === '')) fields[name] = value;

  const file = files[0];
  if (file === undefined) return parseAccountBody(fields, claimPaymentRequestSchema);
  const body = parseAccountBody(fields, claimPaymentFieldsSchema);
  if (typeof file === 'string') throw refuse(400, PAYMENT_PROOF_REQUIRED, 'PROOF_INVALID');
  if (file.size === 0) throw refuse(400, 'This file is empty. Choose another one.', 'PROOF_INVALID');
  if (file.size > PAYMENT_PROOF_IMAGE_MAX_BYTES) throw tooLarge();
  if (proofFormatOf(Buffer.from(await file.slice(0, 16).arrayBuffer())) === null) throw refuse(415, PAYMENT_PROOF_TYPE_MESSAGE, 'PROOF_TYPE');
  return { ...body, proofFile: file };
}

/** Stores the picture. Every failure names the picture field, so the form can say it there. */
export async function storeProof(file: Blob): Promise<PrivateImage> {
  let stored: PrivateImage;
  try {
    stored = await uploadPrivateImage(file, { subfolder: 'payment-proofs', formats: 'jpg,png,webp' });
  } catch (err) {
    if (err instanceof HttpError && err.status === 503) throw refuse(503, 'Pictures cannot be uploaded right now. Paste a link to the receipt instead.', 'PROOF_UPLOAD_FAILED');
    if (err instanceof HttpError) throw refuse(err.status, err.message, 'PROOF_UPLOAD_FAILED');
    console.error('[seller-backend] a payment proof was not uploaded', err instanceof Error ? err.name : 'unknown');
    throw refuse(502, 'Image upload did not work. Please try again in a moment.', 'PROOF_UPLOAD_FAILED');
  }
  if (!(stored.format in CONTENT_TYPES)) {
    await removeProof(stored);
    throw refuse(415, PAYMENT_PROOF_TYPE_MESSAGE, 'PROOF_TYPE');
  }
  return stored;
}

/** Only for a picture that did not become part of a payment. Never throws. */
export async function removeProof(image: { publicId: string }): Promise<void> {
  await deleteAsset(image.publicId, 'image', true);
}

/** The picture itself. The caller has already checked who asks. The content type comes from the bytes, so nothing else is ever passed on as a picture. */
export async function proofResponse(image: { publicId: string; format: string } | null | undefined): Promise<Response> {
  if (!image) throw new HttpError(404, 'Payment not found');
  const bytes = await readPrivateImage(image.publicId, image.format);
  const format = proofFormatOf(bytes);
  if (format === null) throw new HttpError(502, 'The picture could not be loaded. Please try again in a moment.');
  return new Response(new Uint8Array(bytes), {
    headers: {
      'Content-Type': CONTENT_TYPES[format],
      'Content-Disposition': 'inline; filename="payment-proof.' + format + '"',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
