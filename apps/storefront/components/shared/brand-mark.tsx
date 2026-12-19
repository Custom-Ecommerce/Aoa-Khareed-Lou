import { cn } from "@/lib/utils";
import { BRAND } from "@/lib/brand";
import { LogoMark } from "@/components/brand/logo-mark";
import Image from "next/image";
import Link from "next/link";
import React from "react";

export interface BrandView {
  name: string;
  /** The logo the admin uploaded (site settings), with its alt text. Without one the AoaKhareedLou mark (components/brand/logo-mark.tsx) is drawn. */
  logo?: { url: string; alt: string } | null;
}

/**
 * The brand link. Sprint 15 phase 7B: two forms.
 *  - "mark" (the header): ONLY the logo, no name text. The link's name is "<name> home" (aria-label), so a screen reader hears the name and where it goes.
 *  - "lockup" (the footer): the logo and the name as text.
 * The name and an uploaded logo come from the site settings when the page passes them, and from the code's brand name otherwise.
 */
export function BrandMark({
  className,
  href = "/",
  brand,
  form = "lockup",
  ...props
}: Omit<React.ComponentProps<typeof Link>, "href"> & { href?: string; brand?: BrandView; form?: "mark" | "lockup" }) {
  const name = brand?.name ?? BRAND.name;
  const logo = brand?.logo ?? null;
  const picture =
    logo !== null ? (
      <Image src={logo.url} alt={form === "mark" ? "" : logo.alt} width={160} height={32} className="h-9 w-auto max-w-40 shrink-0 object-contain" />
    ) : (
      <LogoMark className="size-9" />
    );
  return (
    <Link
      href={href}
      aria-label={form === "mark" ? `${name} home` : undefined}
      className={cn("flex items-center gap-2.5 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50", className)}
      {...props}
    >
      {picture}
      {form === "lockup" ? (
        <>
          <span className="truncate font-heading text-xl font-semibold tracking-tight text-foreground">{name}</span>
          {/* The link's name is what is seen, then where it goes. */}
          <span className="sr-only">, home page</span>
        </>
      ) : null}
    </Link>
  );
}
