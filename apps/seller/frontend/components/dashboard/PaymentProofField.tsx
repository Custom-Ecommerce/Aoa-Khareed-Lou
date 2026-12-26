"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PROOF_IMAGE_TYPES, proofFileProblem } from "@/lib/subscription-view";

/**
 * Sprint 17 (D-144, decision 15): the screenshot of the transfer. One picture, checked here (type and size) and again by the server; it is sent with the
 * form, so nothing is stored before the seller says "I have paid".
 */
export function PaymentProofField({ file, problem, disabled, onChange }: { file: File | null; problem?: string; disabled: boolean; onChange: (file: File | null, problem?: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (file === null) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function choose(event: ChangeEvent<HTMLInputElement>) {
    const chosen = event.target.files?.[0];
    // The same file can be chosen again after it was removed.
    event.target.value = "";
    if (!chosen) return;
    const refused = proofFileProblem(chosen);
    if (refused === null) onChange(chosen);
    else onChange(null, refused);
  }

  return (
    <div role="group" aria-labelledby="payment-screenshot-label" aria-describedby="payment-screenshot-help" className="space-y-2" data-slot="payment-screenshot">
      <p id="payment-screenshot-label" className="text-sm font-medium">
        Screenshot of the transfer
      </p>
      {file !== null && preview !== null ? (
        <div className="flex items-start gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={preview}
            alt="The screenshot you chose"
            className="h-40 w-28 shrink-0 rounded-lg border border-border bg-muted/40 object-contain"
            onError={() => onChange(null, "This file could not be read as a picture. Choose another one.")}
          />
          <p className="min-w-0 break-all text-sm text-muted-foreground">{file.name}</p>
        </div>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <input ref={input} type="file" accept={PROOF_IMAGE_TYPES.join(",")} className="sr-only" tabIndex={-1} aria-hidden="true" data-slot="payment-screenshot-input" onChange={choose} />
        <Button type="button" variant="outline" className="min-h-11" disabled={disabled} onClick={() => input.current?.click()}>
          <Upload className="size-4" aria-hidden="true" />
          {file === null ? "Upload a screenshot" : "Choose another"}
        </Button>
        {file !== null ? (
          <Button type="button" variant="ghost" className="min-h-11 text-destructive" disabled={disabled} onClick={() => onChange(null)}>
            <X className="size-4" aria-hidden="true" /> Remove
            <span className="sr-only"> the screenshot</span>
          </Button>
        ) : null}
      </div>
      <p id="payment-screenshot-help" className="text-xs text-muted-foreground">
        JPG, PNG or WebP, at most 5 MB. Only you and our team can see it.
      </p>
      {problem ? (
        <p role="alert" className="text-sm text-destructive">
          {problem}
        </p>
      ) : null}
    </div>
  );
}
