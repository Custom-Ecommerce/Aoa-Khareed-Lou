import type { Metadata } from "next";
import React from "react";
import "./concepts.css";

/**
 * Sprint 15 phase 6 (direction round): three homepage concepts for the owner to compare, /concepts/a, /concepts/b and /concepts/c. All of them live in this one
 * folder and nothing else links here: not the header, not the footer, not the sitemap (app/sitemap.ts lists fixed paths), and robots.txt disallows /concepts.
 * Never indexed. Static like the live home page (no headers(), no cookies(): the visitor's accent, font and motion come from the head scripts of the marketing
 * root layout), refreshed every minute. The live home page is not touched.
 */
export const revalidate = 60;
export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  referrer: "no-referrer",
};

export default function ConceptsLayout({ children }: { children: React.ReactNode }) {
  // Each page renders its own <ConceptMotion />, so moving between concepts sets up the new page's blocks.
  return <>{children}</>;
}
