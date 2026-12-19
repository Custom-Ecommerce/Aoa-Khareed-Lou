import "server-only";

import { BRAND } from "@/lib/brand";
import { loadPublicPlans } from "@/lib/public-plans";
import { toPlanCard, type PlanCardView } from "@/lib/plan-view";
import type { SiteView } from "@/lib/site-content-chain";
import { loadSiteContent } from "@/lib/site-content";
import { closingModel, footerModel, heroModel, settingsModel, supportModel, type FooterModel } from "@/lib/site-view";
import { getSellerPortalUrl } from "@/lib/urls";

/**
 * Sprint 15 phase 6 (phase 7: the three website themes): what the home pages print that already exists. Words come from the admin's Site content through the Phase 3 chain (live, then the
 * last good copy, then the seed: loadSiteContent never throws), the plans from the live plan list (loadPublicPlans: "unavailable" is said, never made up).
 * Nothing here reads the request (no headers(), no cookies()), so the concept pages stay static and refresh every minute like the live home page.
 */
export interface Story {
  brand: string;
  /** The hero of Site content: the "turn" headline and lead. Empty when the section is unpublished; the concept then shows its own new words only. */
  turnTitle: string;
  turnLead: string;
  /** The label of the one sign-up button ("Start free"). */
  ctaLabel: string;
  signupUrl: string;
  closing: { title: string; lead: string; cta: string; note: string } | null;
  support: { title: string; description: string } | null;
  supportHeading: string;
  plans: { status: "ok"; free: PlanCardView | null; paid: PlanCardView[] } | { status: "unavailable" };
  footer: FooterModel;
}

/** `site` is given by the Preview (the admin's DRAFT content); the live pages leave it out and read the published content. */
export async function loadStory(given?: SiteView): Promise<Story> {
  const [site, plans] = await Promise.all([given ?? loadSiteContent(), loadPublicPlans()]);
  const settings = settingsModel(site, BRAND.name);
  const hero = heroModel(site);
  const support = supportModel(site);
  // The card that says "Support in Urdu and English" when it is published, else the first card.
  const card = support?.cards.find((c) => /urdu/i.test(c.title)) ?? support?.cards[0] ?? null;
  const cards = plans.status === "ok" ? plans.plans.map(toPlanCard) : [];
  return {
    brand: settings.brandName,
    turnTitle: hero?.headline ?? "",
    turnLead: hero?.lead ?? "",
    ctaLabel: hero?.primaryCta || "Start free",
    signupUrl: getSellerPortalUrl("signup"),
    closing: closingModel(site),
    support: card === null ? null : { title: card.title, description: card.description },
    supportHeading: support?.heading.title ?? "",
    plans: plans.status === "ok" ? { status: "ok", free: cards.find((c) => c.isFree) ?? null, paid: cards.filter((c) => !c.isFree) } : { status: "unavailable" },
    footer: footerModel(site, BRAND.name),
  };
}
