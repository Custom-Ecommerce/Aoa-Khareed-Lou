import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

/** Sprint 15 phase 8: a product or category picture at a fixed size, with a quiet placeholder when there is none (no layout jump either way). */
export function Thumb({ src, alt = "", className }: { src: string | null | undefined; alt?: string; className?: string }) {
  return (
    <span className={cn("relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-muted text-muted-foreground", className)}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} loading="lazy" decoding="async" className="size-full object-cover" />
      ) : (
        <ImageOff className="size-4" aria-hidden="true" />
      )}
    </span>
  );
}
