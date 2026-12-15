import type { WebsiteThemeId } from "@markaz/design-tokens";
import type { ReactNode } from "react";

/**
 * Sprint 15 phase 7: makes a part of a page wear a website theme that is not the saved one (the owner's preview). Every rule of a theme is keyed on the
 * attribute data-site, so a wrapper carrying it is enough; <html data-site> (the saved theme) still applies outside it.
 */
export function ThemeScope({ theme, children }: { theme: WebsiteThemeId; children: ReactNode }) {
  return (
    <div data-site={theme} className="contents">
      {children}
    </div>
  );
}
