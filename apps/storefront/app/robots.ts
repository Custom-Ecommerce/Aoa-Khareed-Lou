import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

/** Marketing pages are open. Tenant and API routes are not for search engines. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Phase 6: the homepage concepts of the direction round are for the owner only. Phase 7: so is the website theme preview.
        disallow: ["/api/", "/tenant/", "/site-preview", "/concepts", "/theme-preview"],
      },
    ],
    sitemap: new URL("/sitemap.xml", SITE_URL).toString(),
  };
}
