import { errorResponse } from '@/lib/admin-auth';
import { authorizeAdmin } from '@/lib/admin-session';
import { readPaymentProofFor } from '@/lib/admin-subscription-payments';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/admin/subscription-payments/:id/proof (Sprint 17, D-144, decision 15). The picture the seller sent as proof, for the levels that may
 * decide payments. It stays readable after the decision.
 *
 *   200 the picture   401 no session   403 the level may not review payments   404 no such payment or no picture   502, 503 the seller backend
 */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  try {
    const { userId } = await authorizeAdmin(request, 'payments.decide');
    return await readPaymentProofFor(context, userId);
  } catch (err) {
    return errorResponse(err);
  }
}
