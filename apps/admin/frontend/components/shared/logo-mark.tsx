import type { SVGProps } from "react";
import { LOGO_MARK_PATH, LOGO_TILE_TRANSFORM } from "@markaz/contracts/brand";
import { cn } from "@/lib/utils";

/**
 * The AoaKhareedLou logo mark (the letter A as a shop doorway with a hang-tag hole), drawn from the one path in @markaz/contracts (src/brand.ts), the same path the
 * marketing site and the brand/ files use. The tile is the accent's primary with primary-foreground on it, so it follows the active accent and light/dark.
 * The picture is decoration: the link around it carries the accessible name.
 */
export function LogoMark({ className, ...props }: Omit<SVGProps<SVGSVGElement>, "viewBox" | "children">) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false" className={cn("size-8 shrink-0", className)} {...props}>
      <rect width="64" height="64" rx="15" className="fill-primary" />
      <path transform={LOGO_TILE_TRANSFORM} d={LOGO_MARK_PATH} fillRule="evenodd" className="fill-primary-foreground" />
    </svg>
  );
}
