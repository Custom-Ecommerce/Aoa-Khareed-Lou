import type { WebsiteThemeId } from "@markaz/design-tokens";
import "./kit.css";
import type { SiteView } from "@/lib/site-content-chain";
import { HomeDusk } from "./dusk/home";
import { HomeEditorial } from "./editorial/home";
import { loadStory } from "./kit/story";
import { HomePlayful } from "./playful/home";

/**
 * Sprint 15 phase 7: the home page of a website theme. The live home page, the owner's preview and the older concept addresses all render THIS, so there is one set of components and no copy. The words and facts come from one source (loadStory:
 * the admin's Site content, the live plans, the payment wording); a theme only chooses how they are composed.
 */
export async function ThemedHome({ theme, site }: { theme: WebsiteThemeId; site: SiteView }) {
  const story = await loadStory(site);
  if (theme === "editorial") return <HomeEditorial story={story} site={site} />;
  if (theme === "playful") return <HomePlayful story={story} site={site} />;
  return <HomeDusk story={story} site={site} />;
}
