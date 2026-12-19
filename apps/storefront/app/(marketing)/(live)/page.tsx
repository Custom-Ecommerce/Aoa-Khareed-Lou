import type { Metadata } from "next";
import { ThemedHome } from "@/components/website/themed-home";
import { loadPlatformAppearance } from "@/lib/platform-theme";
import { BRAND } from "@/lib/brand";
import { loadCardCheckout } from "@/lib/platform-payments";
import { marketingPaymentCopy } from "@/lib/marketing-payments";
import { loadSiteContent } from "@/lib/site-content";
import { faqModel, heroModel, settingsModel, shareImage } from "@/lib/site-view";
import { SITE_URL, buildPageMetadata } from "@/lib/seo";
import { faqData, jsonLd, organizationData } from "@/lib/structured-data";

export async function generateMetadata(): Promise<Metadata> {
  const site = await loadSiteContent();
  const settings = settingsModel(site, BRAND.name);
  return buildPageMetadata({ brand: (await loadPlatformAppearance()).name,
    absoluteTitle: settings.tagline ? `${settings.brandName}: ${settings.tagline}` : undefined,
    description: heroModel(site)?.lead,
    path: "/",
    image: shareImage(site, BRAND.name),
  });
}

export default async function MarketingPage() {
  const site = await loadSiteContent();
  // The website theme is the owner's choice in the admin console, read from the same cached answer as the layout (one render, one answer); dusk when unreachable.
  const { website } = await loadPlatformAppearance();
  // Structured data says only what is published: the organisation from the site settings, and the FAQ only while there is one.
  const faq = faqData(faqModel(site, marketingPaymentCopy(await loadCardCheckout()))?.items ?? null);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(organizationData(settingsModel(site, BRAND.name), SITE_URL.toString())) }} />
      {faq ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(faq) }} /> : null}
      <ThemedHome theme={website} site={site} />
    </>
  );
}
