"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { LogoMark } from "@/components/shared/LogoMark";
import { usePlatformName } from "@/components/shared/PlatformName";

/** The logo mark above the auth card. The link carries the name for screen readers; the picture is decoration. 48 px, a comfortable target. */
export function AuthLogo() {
  const name = usePlatformName();
  return (
    <Link href="/" aria-label={`${name} home`} className="rounded-2xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
      <LogoMark className="size-12" />
    </Link>
  );
}

/** The platform's name, once, in small text under the card. */
export function AuthFooter() {
  const name = usePlatformName();
  return (
    <footer className="relative z-10 px-4 pb-6 text-center text-xs text-muted-foreground">
      {name} seller portal
    </footer>
  );
}

/** The heading of an auth card: the one h1 and a short line under it. No eyebrow label. */
export function AuthHeading({ title, intro }: { title: string; intro?: ReactNode }) {
  return (
    <div className="mb-6 text-center">
      <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground [overflow-wrap:anywhere] sm:text-3xl">{title}</h1>
      {intro ? <p className="mt-2 text-sm text-muted-foreground [overflow-wrap:anywhere]">{intro}</p> : null}
    </div>
  );
}
