import type { SVGProps } from "react";
import { LOGO_MARK_PATH, LOGO_TILE_TRANSFORM } from "@markaz/contracts/brand";
import { cn } from "@/lib/utils";

/**
 * The AoaKhareedLou logo mark: the letter A built as a shop doorway (an arched opening under a pointed roof) with a small hang-tag hole near the top. One path,
 * fill-rule evenodd, drawn in a 64 x 64 box. The path lives in @markaz/contracts (src/brand.ts), so the seller portal and the admin console draw the same mark;
 * brand/build-brand.mjs writes the SVG files from the same path (a test keeps them equal). brand/README.md says how to replace the logo.
 *
 * Colours come from the design tokens only: the "tile" variant is the accent's primary with primary-foreground on it, so it follows the active accent and
 * light/dark; the "mono" variant draws in the surrounding text colour (currentColor), for one-colour uses. The picture is decoration: the link or button around
 * it carries the accessible name.
 */
export { LOGO_MARK_PATH, LOGO_TILE_TRANSFORM };

export function LogoMark({ variant = "tile", className, ...props }: { variant?: "tile" | "mono" } & Omit<SVGProps<SVGSVGElement>, "viewBox" | "children">) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false" className={cn("size-9 shrink-0", className)} {...props}>
      {variant === "tile" ? (
        <>
          <rect width="64" height="64" rx="15" className="fill-primary" />
          <path transform={LOGO_TILE_TRANSFORM} d={LOGO_MARK_PATH} fillRule="evenodd" className="fill-primary-foreground" />
        </>
      ) : (
        <path d={LOGO_MARK_PATH} fillRule="evenodd" fill="currentColor" />
      )}
    </svg>
  );
}
