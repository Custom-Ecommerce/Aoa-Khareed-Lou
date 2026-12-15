import { PLATFORM_NAME_DEFAULT } from "@markaz/contracts/brand";

const rawRootDomain = process.env.ROOT_DOMAIN || "markazify.com";
const publicDomain = rawRootDomain.includes("localhost")
  ? "markazify.com"
  : rawRootDomain.replace(/^https?:\/\//, "").replace(/\/+$/, "");

/**
 * Sprint 15 phase 7B: BRAND.name is the BUILT-IN name (contracts/src/brand.ts). What a visitor sees is the owner's saved name when there is one: pages read it with
 * loadPlatformAppearance() (lib/platform-theme.ts) and fall back to this.
 */
export const BRAND = {
  name: PLATFORM_NAME_DEFAULT,
  domain: publicDomain,
  adminPreviewUrl: `seller.${publicDomain}/admin`,
} as const;
