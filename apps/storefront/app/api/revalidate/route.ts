import { revalidateTag } from "next/cache";
import { handleRevalidateRequest, PLATFORM_BANNER_TAG } from "@markaz/platform-kit/revalidate";
import { forgetPlatformBanners } from "@/lib/platform-banner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Cache-purge endpoint called by the seller and admin backends. The secret travels in the x-revalidate-secret header only. */
export function POST(request: Request): Promise<Response> {
  return handleRevalidateRequest(request, {
    secret: process.env.REVALIDATE_SECRET,
    purge: (tag) => {
      // The platform banner is a copy in this process, not a fetch a tag can reach (S12-B6).
      if (tag === PLATFORM_BANNER_TAG) forgetPlatformBanners();
      revalidateTag(tag);
    },
  });
}
