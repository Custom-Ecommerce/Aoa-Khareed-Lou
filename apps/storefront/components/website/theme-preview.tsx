import type { WebsiteThemeId } from "@markaz/design-tokens";
import { MarketingChrome } from "@/components/marketing/layout/marketing-chrome";
import { loadSiteContent } from "@/lib/site-content";
import { ThemeScope } from "./theme-scope";
import { ThemedHome } from "./themed-home";

/**
 * Sprint 15 phase 7: a whole page of the site (header, home, footer) in one website theme, whatever theme is saved. The owner's preview
 * (/theme-preview/<theme>) and the older /concepts/a, b and c render this, which renders the same components as the live home page. Read-only; the callers
 * mark the page noindex.
 */
export async function ThemePreview({ theme }: { theme: WebsiteThemeId }) {
  const site = await loadSiteContent();
  return (
    <ThemeScope theme={theme}>
      <MarketingChrome site={site}>
        <ThemedHome theme={theme} site={site} />
      </MarketingChrome>
    </ThemeScope>
  );
}
