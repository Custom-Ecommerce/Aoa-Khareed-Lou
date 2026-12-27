import type { NextRequest } from 'next/server';
import { internalContactStatusSchema } from '@/lib/contracts';
import { adminContactStatus } from '@/lib/admin-support';
import { moderationAction } from '@/lib/moderation';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** POST /api/internal/support/contact/status (Sprint 17, decision 24). Signed by the admin backend only (MODERATION_API_SECRET); a seller session means nothing here. Marks a PLATFORM contact message handled or opens it again, under a compare-and-set on the revision. 404 for a store's message. 409 CONTACT_REVISION_CONFLICT. */
export function POST(request: NextRequest): Promise<Response> {
  return moderationAction(request, internalContactStatusSchema, (input, adminId) => adminContactStatus(input, adminId));
}
