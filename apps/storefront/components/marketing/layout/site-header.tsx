import { BrandMark } from "@/components/shared/brand-mark";
import { Button } from "@/components/ui/button";
import { navLinks } from "@/content/marketing/nav";
import { BRAND } from "@/lib/brand";
import type { SiteView } from "@/lib/site-content-chain";
import { isLinkLive, settingsModel } from "@/lib/site-view";
import { getSellerPortalUrl } from "@/lib/urls";
import { ActiveLink } from "./active-link";
import { MobileNav } from "./mobile-nav";
import { NavShell } from "./nav-shell";

/**
 * Sprint 15 phase 7B: the one header of every website theme. The logo MARK only on the left (the name is its accessible name; the name as text is in the footer),
 * the links in the middle, "Log in" and the one primary "Start free" on the right. It sticks to the top, turns into a floating bar after a little scroll and slips away
 * while the visitor reads on (nav-shell.tsx). On a phone the links go into a full-screen menu (mobile-nav.tsx); both lists are in the HTML, so without a script every link is
 * still reachable. The themes only restyle it (the shared website stylesheet, classes mk-nav-*); the logic is the same for all three.
 */
export function SiteHeader({ site }: { site: SiteView }) {
  const settings = settingsModel(site, BRAND.name);
  const brand = { name: settings.brandName, logo: settings.logo };
  // A link to a part that is hidden is not offered (no link to nothing).
  const links = navLinks.filter((link) => isLinkLive(site, link.href));
  return (
    <NavShell>
      <div className="mk-nav-bar">
        <BrandMark form="mark" brand={brand} className="mk-nav-logo" />
        <nav aria-label="Main navigation" className="mk-nav-links">
          {links.map((link) => (
            <ActiveLink key={link.href} href={link.href} className="mk-nav-link">
              {link.label}
            </ActiveLink>
          ))}
        </nav>
        <div className="mk-nav-actions">
          <Button asChild variant="ghost" className="mk-nav-login hidden min-h-11 rounded-full px-4 text-base font-medium lg:inline-flex">
            <a href={getSellerPortalUrl("login")}>Log in</a>
          </Button>
          <Button asChild className="mk-nav-cta min-h-11 rounded-full px-5 text-base font-semibold shadow-none">
            <a href={getSellerPortalUrl("signup")}>Start free</a>
          </Button>
          <MobileNav brandName={settings.brandName} links={links} />
        </div>
      </div>
    </NavShell>
  );
}
