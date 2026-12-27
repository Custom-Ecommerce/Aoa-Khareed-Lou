"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useCan } from "@/components/dashboard/capabilities";

/** A link for a level that can open its page; plain text for one that cannot (the page would only say so). */
export function LevelLink({ capability, href, className, children }: { capability: string; href: string; className?: string; children: ReactNode }) {
  if (!useCan(capability)) return <span className="block max-w-56 truncate">{children}</span>;
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}
