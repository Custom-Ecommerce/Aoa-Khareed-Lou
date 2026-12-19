"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * The scroll behaviour of the header (one component for all three website themes; the themes only restyle it, through tokens and classes in the shared website stylesheet).
 * It sets two attributes on the <header> and never re-renders, so nothing moves:
 *  - data-scrolled="true" after a little scroll: the bar turns from a flat full-width bar into a floating, softly lifted one.
 *  - data-hidden="true" while the visitor scrolls DOWN the page; any scroll up, a focus inside the header, or an open menu brings it back at once.
 * With reduced motion (the device setting, or the visitor's own choice on this site) the header never hides and nothing is animated. Without a script the
 * header is simply a sticky bar. The header's height never changes, so the page below never shifts.
 */
export function NavShell({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const header = ref.current;
    if (!header) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const reduced = () => document.documentElement.getAttribute("data-motion") === "reduced" || (media.matches && document.documentElement.getAttribute("data-motion") !== "full");
    const menuOpen = () => header.querySelector("details[open]") !== null;
    let lastY = window.scrollY;
    let frame = 0;

    const apply = () => {
      frame = 0;
      const y = Math.max(0, window.scrollY);
      const delta = y - lastY;
      header.dataset.scrolled = y > 24 ? "true" : "false";
      if (reduced() || menuOpen() || y < 160 || header.contains(document.activeElement)) {
        header.dataset.hidden = "false";
        lastY = y;
        return;
      }
      // A small hysteresis: down by 10 px hides, up by 4 px shows, so a trembling finger does not flicker it.
      if (delta > 10) {
        header.dataset.hidden = "true";
        lastY = y;
      } else if (delta < -4) {
        header.dataset.hidden = "false";
        lastY = y;
      }
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(apply);
    };
    const show = () => {
      header.dataset.hidden = "false";
    };
    apply();
    window.addEventListener("scroll", onScroll, { passive: true });
    header.addEventListener("focusin", show);
    header.addEventListener("pointerenter", show);
    return () => {
      window.removeEventListener("scroll", onScroll);
      header.removeEventListener("focusin", show);
      header.removeEventListener("pointerenter", show);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <header ref={ref} className="mk-header mk-nav" data-scrolled="false" data-hidden="false">
      {children}
    </header>
  );
}
