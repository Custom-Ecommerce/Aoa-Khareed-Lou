"use client";

import { ImageOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { thumbUrl } from "@/lib/thumb-url";
import { cn } from "@/lib/utils";

/**
 * Sprint 15 phase 8: a product or category picture at a fixed size. The box is the loading placeholder (a quiet muted square of the same size), so the
 * picture arriving moves nothing. No picture, or one that cannot be loaded, shows the same quiet "no picture" mark instead of a broken-image icon.
 * `alt` is empty by default: in a list the name stands next to the picture, and a screen reader should not read it twice.
 */
export function Thumb({ src, alt = "", className, size = 48 }: { src: string | null | undefined; alt?: string; className?: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  const image = useRef<HTMLImageElement>(null);
  // A picture that failed before this component hydrated never fires onError here, so look at it once it is mounted.
  useEffect(() => {
    const el = image.current;
    if (el && el.complete && el.naturalWidth === 0) setFailed(true);
  }, [src]);
  useEffect(() => setFailed(false), [src]);
  const shown = src && !failed ? thumbUrl(src, size) : null;
  return (
    <span className={cn("relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted text-muted-foreground", className)}>
      {shown ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img ref={image} src={shown} alt={alt} width={size} height={size} loading="lazy" decoding="async" onError={() => setFailed(true)} className="size-full object-cover" />
      ) : (
        <ImageOff className="size-4" aria-hidden="true" />
      )}
    </span>
  );
}
