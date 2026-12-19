"use client";

import { Check, ExternalLink } from "lucide-react";
import { THEME_IDS, WEBSITE_THEMES, websiteThemePreview, type ThemeId, type WebsiteThemeId, type WebsiteThemeInfo } from "@markaz/design-tokens";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/**
 * One website theme: its real home page (a picture of the marketing site in the draft accent, light and dark by this console's own mode) and the choice. "Preview" opens the theme
 * on the marketing site in a new tab without saving anything.
 */
function WebsiteThemeCard({
  theme, accent, selected, current, disabled, previewHref, onSelect,
}: { theme: WebsiteThemeInfo; accent: ThemeId; selected: boolean; current: boolean; disabled: boolean; previewHref: string | null; onSelect: () => void }) {
  return (
    <div
      className={cn(
        "relative flex min-w-0 flex-col overflow-hidden rounded-xl border bg-card text-card-foreground transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
        selected ? "border-primary-ink ring-1 ring-primary-ink" : "border-border hover:border-input",
        disabled && "opacity-80",
      )}
    >
      <label className={cn("flex min-w-0 flex-1 flex-col", disabled ? "cursor-not-allowed" : "cursor-pointer")}>
        <input type="radio" name="platform-website-theme" value={theme.id} checked={selected} disabled={disabled} onChange={onSelect} className="sr-only" />
        <div data-accent={accent} className="wt-looks aspect-[720/461] w-full overflow-hidden border-b border-border bg-muted">
          {/* The pictures are small static files of this console (public/website-themes): a real picture of the theme's home page in every accent, light and dark (18 files).
              CSS shows the one for the accent of the DRAFT on this page (data-accent: what the website would look like once saved) and this console's own light or dark mode
              (globals.css, .wt-look); the others are display: none and lazy, so never fetched. */}
          {THEME_IDS.flatMap((accent) =>
            (["light", "dark"] as const).map((mode) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={`${accent}-${mode}`} data-look={`${accent}-${mode}`} src={websiteThemePreview(theme.id, accent, mode)} alt={`The ${theme.label} website theme, home page, ${accent === "claude" ? "" : accent + " accent, "}${mode}`} width={720} height={461} loading="lazy" decoding="async" className="wt-look size-full object-cover object-top" />
            )),
          )}
        </div>
        <div className="flex flex-1 flex-col gap-1 p-4">
          <div className="flex items-start justify-between gap-2">
            <p className="font-heading text-lg font-semibold">{theme.label}</p>
            <div className="flex shrink-0 flex-col items-end gap-1">
              {current ? <Badge variant="secondary">Current</Badge> : null}
              {selected && !current ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-primary-ink">
                  <Check className="size-3.5" aria-hidden="true" /> Selected
                </span>
              ) : null}
            </div>
          </div>
          <p className="text-sm text-muted-foreground">{theme.description}</p>
        </div>
      </label>
      <div className="border-t border-border px-4 py-2">
        {previewHref !== null ? (
          <a href={previewHref} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 rounded-sm text-sm font-medium text-primary-ink underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Preview {theme.label}
            <ExternalLink className="size-3.5" aria-hidden="true" />
            <span className="sr-only">(opens in a new tab; nothing is saved)</span>
          </a>
        ) : (
          <p className="inline-flex min-h-11 items-center text-sm text-muted-foreground">Preview is not set up on this server.</p>
        )}
      </div>
    </div>
  );
}

/**
 * The "Website theme" card of Settings, Appearance: how the public marketing website is composed and styled. Independent of the accent and the font pairing. It only
 * edits the page's draft (`value`); its previews follow the draft accent.
 */
export function WebsiteThemeSection({
  saved, value, accent, previews, onChange, disabled, lastChanged,
}: { saved: WebsiteThemeId; value: WebsiteThemeId; accent: ThemeId; previews: Record<WebsiteThemeId, string> | null; onChange: (id: WebsiteThemeId) => void; disabled: boolean; lastChanged: string }) {
  return (
    <section aria-labelledby="website-theme-heading" className="flex min-w-0 flex-col gap-4">
      <div>
        <h2 id="website-theme-heading" className="font-heading text-xl font-semibold">
          Website theme
        </h2>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          How the public AoaKhareedLou website looks and is laid out: its home page, type, surfaces and motion. The words, plans and prices are the same in all three. The accent
          and the font pairing below are separate choices that work with any website theme. Seller stores and their storefront themes are not affected.
        </p>
      </div>
      <fieldset className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
        <legend className="sr-only">Website theme</legend>
        {WEBSITE_THEMES.map((theme) => (
          <WebsiteThemeCard
            key={theme.id}
            theme={theme}
            accent={accent}
            selected={value === theme.id}
            current={saved === theme.id}
            disabled={disabled}
            previewHref={previews === null ? null : previews[theme.id]}
            onSelect={() => onChange(theme.id)}
          />
        ))}
      </fieldset>
      <p className="text-sm text-muted-foreground">{lastChanged}</p>
    </section>
  );
}
