import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isObjectId, proxyToBackend } from "@/lib/proxy";
import { CONTACT_NOTE_MAX, CONTACT_STATUSES } from "@/lib/support";

export const dynamic = "force-dynamic";

const refuse = (status: number, error: string): Response => NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

/**
 * POST /api/contact-messages/:id/status { revision, status, note? } (Sprint 17, decision 24). Only the known keys are ever forwarded (the body is rebuilt here);
 * the admin backend checks the capability (contact.read), validates again and writes the audit entry, and the seller backend owns the compare-and-set.
 */
export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await context.params;
  if (!isObjectId(id)) return refuse(404, "Message not found");
  const raw = (await request.json().catch(() => null)) as unknown;
  const { revision, status, note } = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  if (typeof revision !== "number" || !Number.isInteger(revision) || revision < 0) return refuse(400, "Reload the message: its version is missing.");
  if (!CONTACT_STATUSES.some((value) => value === status)) return refuse(400, "Choose open or handled.");
  if (note !== undefined && (typeof note !== "string" || note.trim().length > CONTACT_NOTE_MAX)) return refuse(400, "The note can be at most 1000 characters.");
  return proxyToBackend(request, "/api/admin/contact-messages/" + id + "/status", { method: "POST", body: JSON.stringify({ revision, status, ...(note === undefined ? {} : { note }) }) });
}
