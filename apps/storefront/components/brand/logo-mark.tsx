import type { SVGProps } from "react";
import { cn } from "@/lib/utils";

/**
 * The AoaKhareedLou logo mark: the letter A built as a shop doorway (an arched opening under a pointed roof) with a small hang-tag hole near the top. One path,
 * fill-rule evenodd, drawn in a 64 x 64 box. The same path is in brand/logo-mark.svg (the source file); brand/README.md says how to replace the logo.
 *
 * Colours come from the design tokens only: the "tile" variant is the accent's primary with primary-foreground on it, so it follows the active accent and
 * light/dark; the "mono" variant draws in the surrounding text colour (currentColor), for one-colour uses. The picture is decoration: the link or button around
 * it carries the accessible name.
 */
export const LOGO_MARK_PATH =
  "M28 10H36Q38.5 10 39.4 12.3L57.6 52.6Q59 56 55 56H43V43A11 11 0 0 0 21 43V56H9Q5 56 6.4 52.6L24.6 12.3Q25.5 10 28 10ZM32 18a4 4 0 1 0 0 8a4 4 0 1 0 0-8Z";
export const LOGO_TILE_TRANSFORM = "translate(8 7.25) scale(0.75)";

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
