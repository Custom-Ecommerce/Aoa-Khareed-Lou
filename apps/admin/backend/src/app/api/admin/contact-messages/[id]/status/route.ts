import { errorResponse } from '@/lib/admin-auth';
import { authorizeAdmin } from '@/lib/admin-session';
import { statusContactFor } from '@/lib/admin-support';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** POST /api/admin/contact-messages/:id/status { revision, status, note? } (Sprint 17, decision 24): handled or open again, under a compare-and-set. Needs the contact.read capability, the one that covers this inbox (owner and customer_support; finance and operations get 403). */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }): Promise<Response> {
  try {
    const { userId } = await authorizeAdmin(request, 'contact.read');
    return await statusContactFor(request, context, userId);
  } catch (err) {
    return errorResponse(err);
  }
}
