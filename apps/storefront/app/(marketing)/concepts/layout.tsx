import type { Metadata } from "next";
import React from "react";

/**
 * Sprint 15 phase 6: the three homepage concepts the owner compared, /concepts/a, /concepts/b and /concepts/c. Since phase 7 they are the website themes
 * (a is dusk, b is editorial, c is playful) and these addresses only keep the owner's old links working: each is the same preview as /theme-preview/<theme>,
 * made of the same components. Nothing links here, the sitemap does not list it and robots.txt disallows it. Never indexed.
 */
export const revalidate = 60;
export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "no-referrer",
};

export default function ConceptsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
