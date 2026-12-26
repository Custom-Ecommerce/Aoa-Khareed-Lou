import type { NextRequest } from 'next/server';
import mongoose from 'mongoose';
import { readSignedRequest } from '@/lib/internal-signature';
import { connectSellerDb } from '@/lib/mongo';
import { HttpError, handleRouteError } from '@/lib/http';
import { readPaymentProof } from '@/lib/subscription-payment-admin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/internal/subscription-payments/proof?paymentId (Sprint 17, D-144, decision 15, D-093). Signed by the admin backend, which has checked the
 * operator's level; a seller session means nothing here. The picture stays readable after the payment was confirmed, rejected or voided.
 *
 *   200 the picture   401 not signed   404 no such payment or no picture   502, 503 the image store or the database
 */
export async function GET(request: NextRequest): Promise<Response> {
  try {
    const signed = await readSignedRequest(request);
    if (!signed.ok) return signed.response;
    const id = request.nextUrl.searchParams.get('paymentId');
    if (id === null || !mongoose.isValidObjectId(id)) throw new HttpError(404, 'Payment not found');
    await connectSellerDb().catch(() => {
      throw new HttpError(503, 'Seller database unavailable');
    });
    return await readPaymentProof(id);
  } catch (err) {
    return handleRouteError(err);
  }
}
