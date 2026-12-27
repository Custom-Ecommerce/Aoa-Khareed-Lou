// Sprint 17 B4 (D-144, decision 15): the payment proof as a picture. The routes run for real on the in-memory world; the image store is stubbed.
import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { ADMIN, PaymentModel, type Row, claimPOST, claimed, errorOf, internalListGET, json, payment, payments, rejectPOST, setPayments, signed, subscriptionGET, sellerReq, tokenA, tokenAdmin, tokenB } from './support/subscription-payments-world';

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40, 1)]);
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(40, 1)]);
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.from([40, 0, 0, 0]), Buffer.from('WEBPVP8 '), Buffer.alloc(30, 1)]);
const GIF = Buffer.concat([Buffer.from('GIF89a'), Buffer.alloc(40, 1)]);
const PDF = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(40, 1)]);
const PATH = '/api/subscription/payments/claim';
const MB = 1024 * 1024;

const realFetch = globalThis.fetch;
let uploads: FormData[];
let deleted: FormData[];
let downloads: URL[];
let uploadStatus = 200;
let stored: Buffer = PNG;

beforeEach(() => {
  Object.assign(process.env, { CLOUDINARY_CLOUD_NAME: 'test-cloud', CLOUDINARY_API_KEY: 'key', CLOUDINARY_API_SECRET: 'secret-of-the-store' });
  uploads = [];
  deleted = [];
  downloads = [];
  uploadStatus = 200;
  stored = PNG;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input));
    assert.equal(url.host, 'api.cloudinary.com');
    if (url.pathname.endsWith('/destroy')) {
      deleted.push(init!.body as FormData);
      return Response.json({ result: 'ok' });
    }
    if (url.pathname.endsWith('/download')) {
      downloads.push(url);
      return new Response(new Uint8Array(stored), { headers: { 'content-type': 'image/png' } });
    }
    uploads.push(init!.body as FormData);
    if (uploadStatus !== 200) return Response.json({ error: { message: 'no' } }, { status: uploadStatus });
    return Response.json({ secure_url: 'https://res.cloudinary.com/test-cloud/image/authenticated/s--x--/v1/markaz/payment-proofs/abc.png', public_id: 'markaz/payment-proofs/abc', resource_type: 'image', format: 'png', width: 90, height: 160, bytes: 48 });
  }) as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = realFetch;
  for (const name of ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']) delete process.env[name];
});

function claimForm(token: string, bytes: Buffer | null, fields: Row = {}, file: { name?: string; type?: string } = {}): NextRequest {
  const form = new FormData();
  for (const [name, value] of Object.entries({ paymentId: payments[0]!._id, method: 'jazzcash', reference: 'TX-77812', ...fields })) form.set(name, String(value));
  if (bytes) form.set('proof', new File([new Uint8Array(bytes)], file.name ?? 'slip.png', { type: file.type ?? 'image/png' }));
  return new NextRequest('http://seller.test' + PATH, { method: 'POST', headers: { authorization: 'Bearer ' + token }, body: form });
}

const proofOf = async (token: string | null, id: string): Promise<Response> => {
  const { GET } = await import('../src/app/api/subscription/payments/[id]/proof/route');
  return GET(sellerReq('GET', '/api/subscription/payments/' + id + '/proof', token), { params: Promise.resolve({ id }) });
};
const internalProof = async (id: string, secret?: string): Promise<Response> => {
  const { GET } = await import('../src/app/api/internal/subscription-payments/proof/route');
  return GET(signed('GET', '/api/internal/subscription-payments/proof?paymentId=' + id, undefined, secret));
};
const PROOF = { publicId: 'markaz/payment-proofs/abc', format: 'png', bytes: 48, width: 90, height: 160 };

test('I paid with a screenshot: it is stored as a PRIVATE file, kept on the payment, and the address is never given out', async () => {
  setPayments([payment()]);
  const res = await claimPOST(claimForm(tokenA, PNG));
  assert.equal(res.status, 200);
  const { payment: out } = await json(res);
  assert.deepEqual([out.status, out.hasProofImage, out.proofUrl], ['claimed', true, null]);
  assert.equal(JSON.stringify(out).includes('payment-proofs'), false);
  assert.deepEqual(payments[0]!.proofImage, PROOF);
  assert.equal(uploads.length, 1);
  assert.equal(uploads[0]!.get('type'), 'authenticated');
  assert.equal(uploads[0]!.get('allowed_formats'), 'jpg,png,webp');
});

test('JPG and WebP are accepted too, whatever the name says; a link may come with the picture', async () => {
  for (const bytes of [JPG, WEBP]) {
    setPayments([payment()]);
    const res = await claimPOST(claimForm(tokenA, bytes, { proofUrl: 'https://example.com/slip.jpg' }));
    assert.equal(res.status, 200);
    assert.deepEqual([payments[0]!.proofUrl, payments[0]!.proofImage.publicId], ['https://example.com/slip.jpg', PROOF.publicId]);
  }
});

test('the bytes decide the type: a .png that is text, a GIF and a PDF are refused and never reach the image store', async () => {
  for (const bytes of [Buffer.from('this is only text, not a picture at all'), GIF, PDF]) {
    setPayments([payment()]);
    const err = await errorOf(await claimPOST(claimForm(tokenA, bytes)));
    assert.deepEqual([err.status, err.field], [415, 'proof']);
    assert.match(err.message, /JPG, PNG or WebP/);
    assert.equal(payments[0]!.status, 'requested');
  }
  assert.equal(uploads.length, 0);
});

test('a picture over 5 MB is refused (413), one of exactly 5 MB is accepted, an empty file is refused', async () => {
  setPayments([payment()]);
  const big = await errorOf(await claimPOST(claimForm(tokenA, Buffer.concat([PNG, Buffer.alloc(5 * MB)]))));
  assert.deepEqual([big.status, big.field], [413, 'proof']);
  assert.match(big.message, /5 MB/);
  const empty = await errorOf(await claimPOST(claimForm(tokenA, Buffer.alloc(0))));
  assert.deepEqual([empty.status, empty.field], [400, 'proof']);
  assert.equal(uploads.length, 0);
  assert.equal(payments[0]!.status, 'requested');
  assert.equal((await claimPOST(claimForm(tokenA, Buffer.concat([PNG, Buffer.alloc(5 * MB - PNG.length)])))).status, 200);
});

test('a body that says it is far too large is refused before it is read', async () => {
  setPayments([payment()]);
  const request = new NextRequest('http://seller.test' + PATH, { method: 'POST', headers: { authorization: 'Bearer ' + tokenA, 'content-type': 'multipart/form-data; boundary=x', 'content-length': String(50 * MB) }, body: 'x' });
  const err = await errorOf(await claimPOST(request));
  assert.deepEqual([err.status, err.field], [413, 'proof']);
});

test('no proof at all is refused, as JSON and as a form; a link only still works', async () => {
  setPayments([payment()]);
  const base = { paymentId: payments[0]!._id, method: 'bank', reference: 'TX-1' };
  for (const request of [sellerReq('POST', PATH, tokenA, base), sellerReq('POST', PATH, tokenA, { ...base, proofUrl: null }), claimForm(tokenA, null), claimForm(tokenA, null, { proofUrl: '' })]) {
    const err = await errorOf(await claimPOST(request));
    assert.deepEqual([err.status, err.field], [400, 'proof']);
    assert.match(err.message, /screenshot or paste a link/);
  }
  assert.equal(payments[0]!.status, 'requested');
  const res = await claimPOST(sellerReq('POST', PATH, tokenA, { ...base, proofUrl: 'https://example.com/slip.jpg' }));
  assert.equal(res.status, 200);
  assert.deepEqual([payments[0]!.proofUrl, payments[0]!.proofImage ?? null, uploads.length], ['https://example.com/slip.jpg', null, 0]);
});

test('one file per request, and the form takes no amount or status', async () => {
  setPayments([payment()]);
  const two = claimForm(tokenA, PNG);
  const form = await two.formData();
  form.append('proof', new File([new Uint8Array(JPG)], 'b.jpg', { type: 'image/jpeg' }));
  const twice = await errorOf(await claimPOST(new NextRequest('http://seller.test' + PATH, { method: 'POST', headers: { authorization: 'Bearer ' + tokenA }, body: form })));
  assert.deepEqual([twice.status, twice.field], [400, 'proof']);
  const amount = await errorOf(await claimPOST(claimForm(tokenA, PNG, { amountRs: 1 })));
  assert.deepEqual([amount.status, amount.field], [400, 'amountRs']);
  assert.equal(uploads.length, 0);
});

test('another seller\'s payment, or one already sent, uploads nothing', async () => {
  setPayments([payment()]);
  assert.equal((await claimPOST(claimForm(tokenB, PNG))).status, 404);
  setPayments([claimed()]);
  assert.equal((await claimPOST(claimForm(tokenA, PNG))).status, 409);
  assert.equal(uploads.length, 0);
});

test('an upload that fails says so at the picture and leaves the request open', async () => {
  setPayments([payment()]);
  for (const [status, expected] of [[400, 422], [500, 502]] as const) {
    uploadStatus = status;
    const err = await errorOf(await claimPOST(claimForm(tokenA, PNG)));
    assert.deepEqual([err.status, err.field], [expected, 'proof']);
  }
  delete process.env.CLOUDINARY_API_KEY;
  const off = await errorOf(await claimPOST(claimForm(tokenA, PNG)));
  assert.deepEqual([off.status, off.field], [503, 'proof']);
  assert.match(off.message, /link/);
  assert.equal(payments[0]!.status, 'requested');
});

test('when the payment moved while the picture was sent, the claim is a 409 and the picture is removed again', async () => {
  setPayments([payment()]);
  const original = PaymentModel.findOneAndUpdate;
  PaymentModel.findOneAndUpdate = (filter: Row, change: Row) => {
    payments[0]!.status = 'rejected';
    return original(filter, change);
  };
  try {
    assert.equal((await claimPOST(claimForm(tokenA, PNG))).status, 409);
  } finally {
    PaymentModel.findOneAndUpdate = original;
  }
  assert.deepEqual([deleted.length, deleted[0]!.get('public_id'), deleted[0]!.get('type')], [1, PROOF.publicId, 'authenticated']);
});

test('the uploads count in the hourly allowance of "I paid": the 11th is a 429 and uploads nothing', async () => {
  setPayments([payment()]);
  uploadStatus = 500;
  for (let i = 0; i < 10; i += 1) await claimPOST(claimForm(tokenA, PNG));
  assert.equal((await claimPOST(claimForm(tokenA, PNG))).status, 429);
  assert.equal(uploads.length, 10);
});

test('the seller reads their own picture through a signed, short-lived address the browser never sees', async () => {
  setPayments([claimed({ proofImage: PROOF })]);
  const res = await proofOf(tokenA, payments[0]!._id);
  assert.equal(res.status, 200);
  assert.deepEqual(Buffer.from(await res.arrayBuffer()), PNG);
  assert.deepEqual([res.headers.get('content-type'), res.headers.get('cache-control'), res.headers.get('x-content-type-options')], ['image/png', 'private, no-store', 'nosniff']);
  const query = downloads[0]!.searchParams;
  assert.deepEqual([query.get('public_id'), query.get('type'), query.get('format')], [PROOF.publicId, 'authenticated', 'png']);
  assert.ok(Number(query.get('expires_at')) * 1000 - Date.now() <= 61_000);
  assert.match(query.get('signature') ?? '', /^[0-9a-f]{40}$/);
  assert.equal(downloads[0]!.href.includes('secret-of-the-store'), false);
});

test('another seller cannot read it: the same 404 as an unknown id; no session is 401; an admin session is 403', async () => {
  setPayments([claimed({ proofImage: PROOF })]);
  const id = payments[0]!._id;
  const foreign = await errorOf(await proofOf(tokenB, id));
  const unknown = await errorOf(await proofOf(tokenB, '65a0000000000000000eaaaa'));
  assert.deepEqual([foreign.status, foreign.message], [404, unknown.message]);
  assert.equal((await proofOf(tokenA, 'nope')).status, 404);
  assert.equal((await proofOf(null, id)).status, 401);
  assert.equal((await proofOf(tokenAdmin, id)).status, 403);
  assert.equal(downloads.length, 0);
  assert.equal((await proofOf(tokenA, id)).status, 200);
});

test('a payment with a link only has no picture (404), and a stored file that is not a picture is never passed on', async () => {
  setPayments([claimed({ proofUrl: 'https://example.com/slip.jpg' })]);
  assert.equal((await proofOf(tokenA, payments[0]!._id)).status, 404);
  setPayments([claimed({ proofImage: PROOF })]);
  stored = Buffer.from('<html><script>alert(1)</script></html>');
  assert.equal((await proofOf(tokenA, payments[0]!._id)).status, 502);
});

test('the console reads it only with a signed call; the picture stays after a rejection; lists say only that there is one', async () => {
  setPayments([claimed({ proofImage: PROOF })]);
  const id = payments[0]!._id;
  assert.equal((await internalProof(id, 'z'.repeat(40))).status, 401);
  assert.equal(downloads.length, 0);
  assert.equal((await internalProof(id)).status, 200);
  assert.equal((await internalProof('65a0000000000000000eaaaa')).status, 404);
  assert.equal((await internalProof('nope')).status, 404);
  const path = '/api/internal/subscription-payments/reject';
  assert.equal((await rejectPOST(signed('POST', path, { paymentId: id, reason: 'Amount does not match' }))).status, 200);
  assert.deepEqual([payments[0]!.status, payments[0]!.decidedBy], ['rejected', 'admin:' + ADMIN]);
  assert.equal((await internalProof(id)).status, 200);
  assert.equal(deleted.length, 0);
  const list = await json(await internalListGET(signed('GET', '/api/internal/subscription-payments')));
  assert.equal(list.docs[0].hasProofImage, true);
  assert.equal(JSON.stringify(list).includes('payment-proofs'), false);
  const own = await json(await subscriptionGET(sellerReq('GET', '/api/subscription', tokenA)));
  assert.equal(own.payments[0].hasProofImage, true);
});
