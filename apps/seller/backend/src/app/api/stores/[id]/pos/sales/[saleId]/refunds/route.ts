import { NextResponse, type NextRequest } from 'next/server';
import type { PosRefundRequest } from '@markaz/contracts';
import { posRefundRequestSchema } from '@/lib/contracts';
import { handleRouteError } from '@/lib/http';
import { requireIdempotencyKey } from '@/lib/idempotency';
import { refundSale } from '@/lib/pos-sales';
import { NO_STORE_HEADERS, json, prepareTeamRoute } from '@/lib/team-routes';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST /api/stores/:id/pos/sales/:saleId/refunds  { items: [{ productId, variantId, quantity, restock? }], method, reason?, approval }  header Idempotency-Key (Sprint 10,
 * EP-34.US03.T03). Capability pos.sell; the manager PIN approves. Goes through the return flow: the amount is the return's cap (discount and tax share),
 * the server's. Stock goes back for the lines marked restock; a cash refund comes out of the requester's open shift. Commission stays zero.
 * Sprint 17 (decision 18): one key = one refund; the same key and body again answers the first one (200, Idempotent-Replay: true).
 *
 *   201 { refund, amount, sale, receipt }   200 replay   400 { field } | IDEMPOTENCY_KEY_REQUIRED   401   403 PIN_INVALID   404 POS_SALE_NOT_FOUND
 *   409 POS_REFUND_INVALID | POS_SALE_CHANGED | IDEMPOTENCY_CONFLICT | SHIFT_NOT_OPEN | PIN_NOT_SET   422 POS_REFUND_INVALID { field }   429 PIN_LOCKED
 */
export async function POST(request: NextRequest, context: { params: Promise<{ id: string; saleId: string }> }): Promise<Response> {
  try {
    const { id, saleId } = await context.params;
    const { storeId, actor, body } = await prepareTeamRoute<PosRefundRequest>(request, id, posRefundRequestSchema, 'pos.sell');
    const key = requireIdempotencyKey(request.headers);
    const { replayed, ...payload } = await refundSale(storeId, actor, saleId, body, key);
    if (replayed) return NextResponse.json(payload, { status: 200, headers: { ...NO_STORE_HEADERS, 'Idempotent-Replay': 'true' } });
    return json(payload, 201);
  } catch (err) {
    return handleRouteError(err);
  }
}
