import { notFound } from "next/navigation";
import { normalizeWebsiteThemeId } from "@markaz/design-tokens";
import { ThemePreview } from "@/components/website/theme-preview";

/** The home page in the theme named in the address, whatever theme is saved. The theme only changes how the same content is composed and styled. */
export default async function ThemePreviewPage({ params }: { params: Promise<{ theme: string }> }) {
  const theme = normalizeWebsiteThemeId((await params).theme);
  if (theme === null) notFound();
  return <ThemePreview theme={theme} />;
}
