"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ExternalLink, TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { THEME_IDS, WEBSITE_THEMES, websiteThemePreview, type WebsiteThemeId, type WebsiteThemeInfo } from "@markaz/design-tokens";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, getPlatformWebsiteTheme, updatePlatformWebsiteTheme, type AdminPlatformWebsiteTheme } from "@/lib/api/client";
import { useAdminFetch } from "@/lib/hooks/use-admin-fetch";
import { cn } from "@/lib/utils";

/**
 * One website theme: its real home page (a picture of the marketing site, light and dark by this console's own mode) and the choice. "Preview" opens the theme
 * on the marketing site in a new tab without saving anything.
 */
function WebsiteThemeCard({
  theme, selected, current, disabled, previewHref, onSelect,
}: { theme: WebsiteThemeInfo; selected: boolean; current: boolean; disabled: boolean; previewHref: string | null; onSelect: () => void }) {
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
        <div className="aspect-[720/461] w-full overflow-hidden border-b border-border bg-muted">
          {/* The pictures are small static files of this console (public/website-themes): a real picture of the theme's home page in every accent, light and dark (18 files).
              CSS shows the one for this console's own accent and light or dark mode (globals.css, .wt-look); the others are display: none and lazy, so never fetched. */}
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

function WebsiteThemeForm({ initial }: { initial: AdminPlatformWebsiteTheme }) {
  const router = useRouter();
  const [saved, setSaved] = useState<AdminPlatformWebsiteTheme>(initial);
  const [choice, setChoice] = useState<WebsiteThemeId>(initial.theme);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const dirty = choice !== saved.theme;
  const label = (id: WebsiteThemeId) => WEBSITE_THEMES.find((t) => t.id === id)?.label ?? id;

  async function save() {
    setSaving(true);
    setProblem(null);
    try {
      const next = await updatePlatformWebsiteTheme(choice);
      setSaved(next);
      setChoice(next.theme);
      toast.success(next.revalidated === false ? "Website theme saved. The website picks it up within about a minute." : "Website theme saved. The website has been refreshed.");
      router.refresh();
    } catch (err) {
      setProblem(err instanceof ApiError ? err.message : "The website theme could not be saved. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        if (dirty && saved.canEdit) void save();
      }}
    >
      {!saved.canEdit ? (
        <p role="note" className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm">
          Only an owner can change the website theme. You can see which one is in use and preview the others.
        </p>
      ) : null}
      <fieldset className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3" disabled={saving}>
        <legend className="sr-only">Website theme</legend>
        {WEBSITE_THEMES.map((theme) => (
          <WebsiteThemeCard
            key={theme.id}
            theme={theme}
            selected={choice === theme.id}
            current={saved.theme === theme.id}
            disabled={!saved.canEdit || saving}
            previewHref={saved.previews === null ? null : saved.previews[theme.id]}
            onSelect={() => setChoice(theme.id)}
          />
        ))}
      </fieldset>

      {problem !== null ? (
        <p role="alert" className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
          {problem}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" className="min-h-11" disabled={!saved.canEdit || !dirty || saving}>
          {saving ? "Saving…" : "Save theme"}
        </Button>
        {dirty && saved.canEdit ? (
          <Button type="button" variant="outline" className="min-h-11" onClick={() => setChoice(saved.theme)} disabled={saving}>
            Discard
          </Button>
        ) : null}
        <p className="text-sm text-muted-foreground">
          {saved.isDefault
            ? `No website theme has been saved yet; ${label(saved.theme)}, the default, is in use.`
            : saved.updatedAt !== null
              ? `Last changed ${new Date(saved.updatedAt).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" })}${saved.updatedBy !== null ? " by " + saved.updatedBy : ""}.`
              : ""}
        </p>
      </div>
    </form>
  );
}

/** The "Website theme" card of Settings, Appearance: how the public marketing website is composed and styled. Independent of the accent and the font pairing. */
export function WebsiteThemeSection() {
  const { data, error, refetch } = useAdminFetch((signal) => getPlatformWebsiteTheme(signal), []);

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
      {data !== null ? (
        <WebsiteThemeForm initial={data} />
      ) : error !== null ? (
        <Card role="alert" className="border-destructive/20 bg-destructive/8">
          <CardContent className="flex flex-col items-center gap-4 px-6 py-10 text-center">
            <TriangleAlert className="size-6 text-destructive" aria-hidden="true" />
            <p className="max-w-sm text-sm font-medium text-foreground">{error.message}</p>
            <Button variant="outline" className="min-h-11" onClick={refetch}>
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3" aria-busy="true" aria-label="Loading the website themes">
          {WEBSITE_THEMES.map((theme) => (
            <Skeleton key={theme.id} className="h-80 w-full rounded-xl" />
          ))}
        </div>
      )}
    </section>
  );
}
