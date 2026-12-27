import type { NextRequest } from 'next/server';
import mongoose from 'mongoose';
import { requireDatabase } from '@/lib/accounts';
import { authenticate } from '@/lib/auth';
import { HttpError, handleRouteError } from '@/lib/http';
import { requireSellerActor } from '@/lib/owned-store';
import { assertCan } from '@/lib/services';
import { readOwnProof } from '@/lib/subscription-payments';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/subscription/payments/:id/proof (Sprint 17, D-144, decision 15): the picture the signed-in seller sent as the proof of this payment.
 *
 *   200 the picture (private, never cached)   401 no session   403 an admin session
 *   404 no such payment, no picture, or another seller's payment (the same answer)   502, 503 the image store
 */
export async function GET(request: NextRequest, context: { params: Promise<{ id: string }> }): Promise<Response> {
  try {
    const ctx = await authenticate(request);
    requireSellerActor(ctx);
    assertCan(ctx.actor, 'read', 'subscriptionPayments', ['proofImage']);
    const { id } = await context.params;
    if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'Payment not found');
    await requireDatabase();
    return await readOwnProof(ctx.userId, id);
  } catch (err) {
    return handleRouteError(err);
  }
}
