import type { WebsiteThemeId } from "@markaz/design-tokens";
import type { ReactNode } from "react";

/**
 * Sprint 15 phase 7: makes a page wear a website theme that is not the saved one (the owner's preview). Every rule of a theme is keyed on the attribute data-site.
 * The wrapper carries it for the page's own parts; <html data-site> (the saved theme) would still apply to the shared header and footer, whose rules would then
 * compete with the wrapper's, so the preview also sets it on <html> in a one-line script that runs before anything is painted (the same way the visitor's
 * accent and font are applied). It writes nothing anywhere else; with no script the wrapper alone is enough for the page's own parts.
 */
export function ThemeScope({ theme, children }: { theme: WebsiteThemeId; children: ReactNode }) {
  return (
    <div data-site={theme} className="contents">
      <script dangerouslySetInnerHTML={{ __html: `document.documentElement.setAttribute("data-site",${JSON.stringify(theme)})` }} />
      {children}
    </div>
  );
}
