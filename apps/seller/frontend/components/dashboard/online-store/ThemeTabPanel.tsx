"use client";

import { useState } from "react";
import { Check, Eye, Loader2, Type } from "lucide-react";
import { FormAlert } from "@/components/auth/AccountCard";
import { SectionCard } from "@/components/dashboard/shared/SectionCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { THEME_PICTURES, type ThemeCardData } from "@/lib/online-store-form";
import { cn } from "@/lib/utils";

/** A theme's picture; a file that does not load is replaced by the theme's name, so a broken picture never shows. */
function ThemePicture({ src, name, className }: { src: string | undefined; name: string; className: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <span className={cn("flex items-center justify-center bg-muted text-lg font-semibold", className)}>{name}</span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={"The " + name + " theme with sample products"} loading="lazy" onError={() => setFailed(true)} className={cn("object-cover object-top", className)} />;
}

/**
 * S11-B9b: the theme picker. Choosing saves at once (its own save, apart from the page's draft). "Preview" shows the theme large with sample products; for
 * the theme the store has chosen it also opens the store's own preview.
 */
export function ThemeTabPanel({
  themes,
  chosen,
  notice,
  loadError,
  choosing,
  error,
  onChoose,
  onRetry,
  onPreviewStore,
  onOpenFonts,
}: {
  themes: ThemeCardData[] | null;
  chosen: string;
  notice: string | null;
  loadError: boolean;
  /** The slug being saved right now. */
  choosing: string | null;
  error: string | null;
  onChoose: (slug: string) => void;
  onRetry: () => void;
  onPreviewStore: () => void;
  /** Opens the Appearance tab, where the Fonts section is. */
  onOpenFonts: () => void;
}) {
  const [looking, setLooking] = useState<ThemeCardData | null>(null);
  // The theme in use comes first, so the seller sees what they have before what they could have.
  const ordered = themes ? [...themes].sort((a, b) => Number(b.slug === chosen) - Number(a.slug === chosen)) : null;

  return (
    <>
    <SectionCard title="Theme" description="The design of your storefront. Your products, words and settings stay the same when you switch.">
      {notice ? (
        <div className="mb-4">
          <FormAlert tone="info">{notice}</FormAlert>
        </div>
      ) : null}
      {error ? (
        <div className="mb-4">
          <FormAlert tone="error">{error}</FormAlert>
        </div>
      ) : null}
      {loadError ? (
        <FormAlert tone="error">
          The themes could not be loaded.{" "}
          <button type="button" className="min-h-11 font-medium underline" onClick={onRetry}>
            Try again
          </button>
        </FormAlert>
      ) : themes === null ? (
        <div role="status" aria-busy="true" className="grid gap-4 sm:grid-cols-2">
          <span className="sr-only">Loading themes…</span>
          <Skeleton className="h-72 w-full rounded-xl" />
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      ) : themes.length === 0 ? (
        <p className="text-sm text-muted-foreground">No theme is offered right now. Your store keeps the one it has.</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {(ordered ?? themes).map((theme) => {
            const current = theme.slug === chosen;
            return (
              <li key={theme.slug} data-testid={"theme-card-" + theme.slug} className={cn("flex min-w-0 flex-col overflow-hidden rounded-xl border", current && "border-primary-ink ring-2 ring-primary-ink/30")}>
                <ThemePicture src={THEME_PICTURES[theme.slug]?.desktop} name={theme.name} className="aspect-[8/5] w-full border-b" />
                <div className="flex flex-1 flex-col gap-3 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold">{theme.name}</h3>
                    {current ? (
                      <Badge>
                        <Check className="size-3" aria-hidden="true" /> Your theme
                      </Badge>
                    ) : null}
                    {theme.connected ? null : <Badge variant="secondary">Not connected yet</Badge>}
                  </div>
                  {theme.bestFor ? (
                    <div className="grid gap-1.5">
                      <p className="text-sm text-muted-foreground">{theme.bestFor.summary}</p>
                      <p className="text-xs">
                        <span className="font-medium">Best for:</span> {theme.bestFor.niches.join(", ")}
                      </p>
                    </div>
                  ) : null}
                  <p className="text-xs text-muted-foreground">
                    Included on every plan{theme.isDefaultForNewStores ? ", default for new stores" : ""}.{theme.supportsCardCheckout ? "" : " Cash on delivery only."}
                  </p>
                  <div className="mt-auto flex flex-wrap gap-2">
                    <Button type="button" className="min-h-11 flex-1" disabled={current || choosing !== null} aria-busy={choosing === theme.slug} onClick={() => onChoose(theme.slug)}>
                      {choosing === theme.slug ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
                      {current ? "Chosen" : "Choose"}
                      <span className="sr-only"> {theme.name}</span>
                    </Button>
                    <Button type="button" variant="outline" className="min-h-11 flex-1" onClick={() => setLooking(theme)}>
                      <Eye className="size-4" aria-hidden="true" /> Preview
                      <span className="sr-only"> {theme.name}</span>
                    </Button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={looking !== null} onOpenChange={(open) => !open && setLooking(null)}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{looking?.name}</DialogTitle>
            <DialogDescription>How the theme looks with sample products, on a computer and on a phone. Your own products and words take their place.</DialogDescription>
          </DialogHeader>
          {looking ? (
            <div className="grid items-start gap-3 sm:grid-cols-[3fr_1fr]">
              <ThemePicture src={THEME_PICTURES[looking.slug]?.desktop} name={looking.name} className="w-full rounded-lg border" />
              <ThemePicture src={THEME_PICTURES[looking.slug]?.mobile} name={looking.name} className="mx-auto w-40 rounded-lg border sm:w-full" />
            </div>
          ) : null}
          <DialogFooter>
            {looking && looking.slug === chosen ? (
              <Button type="button" className="min-h-11" onClick={onPreviewStore}>
                <Eye className="size-4" aria-hidden="true" /> Preview your store
              </Button>
            ) : looking ? (
              <Button
                type="button"
                className="min-h-11"
                disabled={choosing !== null}
                onClick={() => {
                  onChoose(looking.slug);
                  setLooking(null);
                }}
              >
                Choose {looking.name}
              </Button>
            ) : null}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SectionCard>

    {/* S15 phase 10: the font pairings live in the Appearance tab; this card only leads there. */}
    <SectionCard title="Fonts" description="The lettering of your storefront.">
      <div className="flex flex-col items-start gap-3 text-sm text-muted-foreground">
        <p className="flex items-start gap-3">
          <Type className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <span>Each theme comes with its own fonts, and a few pairings chosen to suit it.</span>
        </p>
        <Button type="button" variant="outline" className="min-h-11" onClick={onOpenFonts}>
          Choose fonts
        </Button>
      </div>
    </SectionCard>
    </>
  );
}
