"use client";

import { useEffect } from "react";
import { motionAllowed } from "@/lib/motion-allowed";

/**
 * Sprint 15 phase 6 (phase 7: of every website theme): the only script of the home page. It never hides or moves content on its own and never takes over scrolling: it writes two kinds of
 * CSS variables that the stylesheet turns into small transforms.
 *   [data-cx-pointer]  --px, --py: where a fine pointer is over the block, from -1 to 1 (tilt, parallax).
 *   [data-cx-scroll]   --sp: how far the block has travelled through the window, from 0 (entering at the bottom) to 1 (leaving at the top).
 * With no script, with "Reduced" motion (the visitor's own choice or the device's), or with a touch pointer for the pointer part, the variables stay unset and
 * the page is simply still. Content is in the HTML and visible from the first paint either way.
 */
export function WebsiteMotion() {
  useEffect(() => {
    if (!motionAllowed()) return;
    const root = document.documentElement;
    root.setAttribute("data-cx-motion", "on");
    const cleanups: Array<() => void> = [() => root.removeAttribute("data-cx-motion")];

    if (window.matchMedia("(pointer: fine)").matches) {
      for (const block of Array.from(document.querySelectorAll<HTMLElement>("[data-cx-pointer]"))) {
        let frame = 0;
        const move = (event: PointerEvent) => {
          cancelAnimationFrame(frame);
          frame = requestAnimationFrame(() => {
            const box = block.getBoundingClientRect();
            const x = ((event.clientX - box.left) / box.width) * 2 - 1;
            const y = ((event.clientY - box.top) / box.height) * 2 - 1;
            block.style.setProperty("--px", Math.max(-1, Math.min(1, x)).toFixed(3));
            block.style.setProperty("--py", Math.max(-1, Math.min(1, y)).toFixed(3));
          });
        };
        const leave = () => {
          cancelAnimationFrame(frame);
          block.style.setProperty("--px", "0");
          block.style.setProperty("--py", "0");
        };
        block.addEventListener("pointermove", move, { passive: true });
        block.addEventListener("pointerleave", leave, { passive: true });
        cleanups.push(() => {
          cancelAnimationFrame(frame);
          block.removeEventListener("pointermove", move);
          block.removeEventListener("pointerleave", leave);
        });
      }
    }

    const tracked = Array.from(document.querySelectorAll<HTMLElement>("[data-cx-scroll]"));
    if (tracked.length > 0 && "IntersectionObserver" in window) {
      const visible = new Set<HTMLElement>();
      let frame = 0;
      const update = () => {
        frame = 0;
        const height = window.innerHeight;
        for (const block of visible) {
          const box = block.getBoundingClientRect();
          const progress = (height - box.top) / (height + box.height);
          block.style.setProperty("--sp", Math.max(0, Math.min(1, progress)).toFixed(3));
        }
      };
      const schedule = () => {
        if (frame === 0) frame = requestAnimationFrame(update);
      };
      const observer = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) visible.add(entry.target as HTMLElement);
          else visible.delete(entry.target as HTMLElement);
        }
        schedule();
      });
      for (const block of tracked) observer.observe(block);
      window.addEventListener("scroll", schedule, { passive: true });
      window.addEventListener("resize", schedule, { passive: true });
      cleanups.push(() => {
        observer.disconnect();
        cancelAnimationFrame(frame);
        window.removeEventListener("scroll", schedule);
        window.removeEventListener("resize", schedule);
        for (const block of tracked) block.style.removeProperty("--sp");
      });
    }

    return () => {
      for (const done of cleanups) done();
    };
  }, []);
  return null;
}
