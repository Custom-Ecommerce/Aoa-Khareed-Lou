"use client";

import { cn } from "@/lib/utils";
import Link from "next/link";
import React from "react";
import { LogoMark } from "./LogoMark";
import { usePlatformName } from "./PlatformName";

/**
 * BrandMark: the logo mark + a wordmark in the heading face (the platform's name, as the owner set it in the admin console).
 *
 * Blueprint §3.2: appears in AuthShell top bar (left) and AppSidebar header.
 * Collapses to the logo mark only when the sidebar is in icon mode (hide the
 * <span> via sr-only or conditional render in AppSidebar).
 */
export function BrandMark({
  className,
  href = "/",
  ...props
}: Omit<React.ComponentProps<typeof Link>, "href"> & { href?: string }) {
  const name = usePlatformName();
  return (
    <Link
      href={href}
      className={cn(
        "flex items-center gap-2 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
      aria-label={`${name} Home`}
      {...props}
    >
      <LogoMark />
      <span className="font-heading text-xl font-semibold tracking-tight text-foreground">
        {name}
      </span>
    </Link>
  );
}
