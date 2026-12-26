import { NextRequest } from "next/server";
import { proxyStorePostOnce } from "@/lib/store-proxy";

/** POST /api/proxy/stores/:id/pos/sales/:saleId/refunds (Sprint 10): a counter refund with a manager approval. The browser's Idempotency-Key is forwarded, so a retry is the same refund. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string; saleId: string }> }) {
  const { id, saleId } = await params;
  return proxyStorePostOnce(req, id, `pos/sales/${encodeURIComponent(saleId)}/refunds`, "[proxy store pos refund]");
}
