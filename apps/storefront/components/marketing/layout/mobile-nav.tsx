"use client";

import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { usePathname } from "next/navigation";
import type { NavItem } from "@/content/marketing/nav";
import { getSellerPortalUrl } from "@/lib/urls";
import { ActiveLink } from "./active-link";

const FOCUSABLE = "a[href], button:not([disabled]), summary, input, select, textarea, [tabindex]:not([tabindex='-1'])";

/**
 * The menu of a phone or a tablet: a native <details> whose panel fills the screen. Without a script it already works: the button opens the list of links, a second press
 * closes it. With a script it becomes a proper dialog: the page behind is inert, Tab stays inside the header, Escape closes it and gives the focus back to the
 * button, choosing a link or changing the page closes it, and so does a window wider than the desktop bar. Every row is at least 56 px high and the button 44 px.
 */
export function MobileNav({ brandName, links }: { brandName: string; links: readonly NavItem[] }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const [open, setOpen] = useState(false);
  const [enhanced, setEnhanced] = useState(false);
  const pathname = usePathname();

  useEffect(() => setEnhanced(true), []);

  // A new page closes the menu.
  useEffect(() => {
    if (ref.current) ref.current.open = false;
  }, [pathname]);

  // A window wide enough for the desktop bar closes it.
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 1024px)");
    const onChange = () => {
      if (wide.matches && ref.current) ref.current.open = false;
    };
    wide.addEventListener("change", onChange);
    return () => wide.removeEventListener("change", onChange);
  }, []);

  // While open: the page behind cannot be reached or scrolled; the first link takes the focus.
  useEffect(() => {
    if (!open) return;
    const behind = Array.from(document.querySelectorAll<HTMLElement>("#main-content, footer.mk-footer, a[href='#main-content']"));
    behind.forEach((el) => el.setAttribute("inert", ""));
    document.documentElement.classList.add("mk-menu-lock");
    ref.current?.querySelector<HTMLElement>(".mk-menu-panel a")?.focus();
    return () => {
      behind.forEach((el) => el.removeAttribute("inert"));
      document.documentElement.classList.remove("mk-menu-lock");
    };
  }, [open]);

  const close = (focusButton: boolean) => {
    const el = ref.current;
    if (!el) return;
    el.open = false;
    if (focusButton) el.querySelector<HTMLElement>("summary")?.focus();
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDetailsElement>) => {
    if (!open) return;
    if (event.key === "Escape") {
      event.preventDefault();
      close(true);
      return;
    }
    if (event.key !== "Tab") return;
    // Tab stays inside the header (the page behind is inert as well).
    const scope = ref.current?.closest("header");
    const items = Array.from(scope?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []).filter((el) => el.getClientRects().length > 0);
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <details ref={ref} className="mk-menu" onToggle={(event) => setOpen(event.currentTarget.open)} onKeyDown={onKeyDown}>
      <summary className="mk-menu-button" aria-expanded={enhanced ? open : undefined}>
        <Menu className="mk-menu-icon-open size-6" aria-hidden="true" />
        <X className="mk-menu-icon-close size-6" aria-hidden="true" />
        <span className="sr-only">Menu</span>
      </summary>
      <div className="mk-menu-panel" {...(enhanced ? { role: "dialog", "aria-modal": true, "aria-label": `${brandName} menu` } : {})}>
        <nav aria-label="Mobile navigation" className="mk-menu-links">
          {links.map((link) => (
            <ActiveLink key={link.href} href={link.href} onClick={() => close(false)} className="mk-menu-link">
              {link.label}
            </ActiveLink>
          ))}
        </nav>
        <div className="mk-menu-actions">
          <a href={getSellerPortalUrl("signup")} className="mk-menu-primary" onClick={() => close(false)}>
            Start free
          </a>
          <a href={getSellerPortalUrl("login")} className="mk-menu-secondary" onClick={() => close(false)}>
            Log in
          </a>
        </div>
      </div>
    </details>
  );
}
