"use client";

import { cn } from "@/lib/utils";
import Link from "next/link";
import React from "react";
import { LogoMark } from "./logo-mark";
import { usePlatformName } from "./platform-name";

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
        "flex min-h-11 items-center gap-2 rounded-md outline-none md:min-h-9 focus-visible:ring-3 focus-visible:ring-ring/50",
        className,
      )}
      aria-label={`${name} Admin Home`}
      {...props}
    >
      <LogoMark />
      <span className="font-heading text-xl font-semibold tracking-tight text-foreground">
        {name} <span className="text-muted-foreground text-sm font-normal">Admin</span>
      </span>
    </Link>
  );
}
