"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * A copy-to-clipboard button. Says "Copied" for two seconds (read out politely), and tells the seller the value itself when the browser refuses, so the
 * value is never lost. `what` names the thing copied ("the web address", "the record value") for the accessible name.
 */
export function CopyButton({ value, what, label = "Copy", className }: { value: string; what: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(`Could not copy. Select and copy it yourself: ${value}`);
    }
  }

  return (
    <>
      <Button type="button" variant="outline" className={cn("h-11 shrink-0 md:h-9", className)} onClick={() => void copy()} aria-label={`${label} ${what}`}>
        {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
        {copied ? "Copied" : label}
      </Button>
      <span role="status" className="sr-only">
        {copied ? `Copied ${what}` : ""}
      </span>
    </>
  );
}
