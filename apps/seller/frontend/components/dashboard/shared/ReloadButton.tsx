"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

/** Asks the server for this same page again. For a page the server could not make: there is no client state to keep. */
export function ReloadButton({ children }: { children: ReactNode }) {
  return (
    <Button type="button" variant="clay" className="h-11 px-5 md:h-9" onClick={() => window.location.reload()}>
      {children}
    </Button>
  );
}
