"use client";

import { useState } from "react";
import { ZoomIn } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";

/** Sprint 17 (D-144, decision 15): the screenshot a seller sent as proof. A small picture; a click opens it large. It loads when it comes into view. */
export function ProofPicture({ src, seller }: { src: string; seller: string }) {
  const [large, setLarge] = useState(false);
  const [failed, setFailed] = useState(false);
  const alt = "Payment screenshot from " + seller;
  if (failed) return <p className="text-sm text-destructive">The picture could not be loaded. Reload the page to try again.</p>;
  return (
    <>
      <button
        type="button"
        aria-label={"Enlarge: " + alt}
        onClick={() => setLarge(true)}
        className="relative block size-28 cursor-zoom-in overflow-hidden rounded-lg border border-border bg-muted/40 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" loading="lazy" className="size-full object-cover" onError={() => setFailed(true)} />
        <span className="absolute right-1 bottom-1 rounded-md bg-card p-1 text-foreground">
          <ZoomIn className="size-4" aria-hidden />
        </span>
      </button>
      <Dialog open={large} onClose={() => setLarge(false)} title="Payment screenshot" description={seller} className="max-w-3xl">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {large ? <img src={src} alt={alt} className="mx-auto max-h-[70vh] w-auto max-w-full rounded-lg border border-border object-contain" /> : null}
      </Dialog>
    </>
  );
}
