/*
 * S12-B6: the storefront side of the purge: the purge endpoint clears the banner copy for the platform-banner tag, and the public plans are fetched with the tag
 * the admin backend purges. From packages/storefront-data run:  npx tsx test/purge-wiring.check.ts
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PLATFORM_BANNER_TAG, PUBLIC_PLANS_TAG, isAllowedRevalidateTag } from "@markaz/platform-kit/revalidate";

const app = (path: string): string => readFileSync(join(process.cwd(), "..", "..", "apps", "storefront", ...path.split("/")), "utf8").replace(/\r\n/g, "\n");

const route = app("app/api/revalidate/route.ts");
assert.match(route, /if \(tag === PLATFORM_BANNER_TAG\) forgetPlatformBanners\(\);/, "a banner purge clears the in-process copy");
assert.match(route, /revalidateTag\(tag\);/, "every tag still goes to Next.js");
assert.equal(isAllowedRevalidateTag(PLATFORM_BANNER_TAG), true);

const plans = app("lib/public-plans.ts");
assert.match(plans, /export const PUBLIC_PLANS_TAG = "public-plans";/);
assert.equal(PUBLIC_PLANS_TAG, "public-plans", "the storefront and the admin backend use the same name");
assert.equal(isAllowedRevalidateTag(PUBLIC_PLANS_TAG), true);

const banner = app("lib/platform-banner.ts");
assert.match(banner, /export function forgetPlatformBanners\(\): void \{\s*cached\.clear\(\);/);
console.log("ok   purge wiring on the storefront side");
