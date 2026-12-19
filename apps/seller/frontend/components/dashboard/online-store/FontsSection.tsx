"use client";

import { Check } from "lucide-react";
import { useEffect, useState, type CSSProperties } from "react";
import { storeFontSampleCss } from "@markaz/contracts/store-fonts";
import { Field } from "@/components/dashboard/settings/shared";
import { SectionCard } from "@/components/dashboard/shared/SectionCard";
import { FormAlert } from "@/components/auth/AccountCard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRs } from "@/lib/format";
import { useStoreFetch } from "@/lib/hooks/use-store-fetch";
import { fontCards, fontPairingNotice, readSampleProduct, shownFontPairing, type FontCard } from "@/lib/online-store-form";
import { STORE_OWN_FONTS } from "@/lib/store-own-fonts";
import { FONT_LABELS, THEME_FONT_FAMILIES } from "@/lib/theme-config-form";
import { cn } from "@/lib/utils";
import type { DraftTabProps } from "./fields";

/** Words for a store that has no product yet: plain, and marked as a sample on the card. */
const NEUTRAL = { title: "Sample product name", price: 2500 };

/** Stiletto draws every heading in capitals, whatever the face; the sample does the same so the card matches the store. */
const HEADING_CASE: Record<string, string> = { stiletto: "uppercase tracking-[0.04em]" };

type Sample = { title: string; price: number | null; real: boolean };

/** The store's first product, for the samples. Null while loading; the neutral words when there is none or it cannot be read. */
function useSampleProduct(): Sample | null {
  const storeFetch = useStoreFetch();
  const [sample, setSample] = useState<Sample | null>(null);
  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const res = await storeFetch("/api/dashboard/products?limit=1", { cache: "no-store" });
        const product = res.ok ? readSampleProduct(await res.json()) : null;
        if (live) setSample(product ? { ...product, real: true } : { ...NEUTRAL, real: false });
      } catch {
        if (live) setSample({ ...NEUTRAL, real: false });
      }
    })();
    return () => {
      live = false;
    };
  }, [storeFetch]);
  return sample;
}

function stacksOf(theme: string, card: FontCard): { heading: string; text: string } {
  if (card.headingStack && card.textStack) return { heading: card.headingStack, text: card.textStack };
  const own = STORE_OWN_FONTS[theme] ?? STORE_OWN_FONTS.stiletto!;
  return { heading: own.heading, text: own.text };
}

/** The live sample of one pairing: the store's own name as a heading, a product title and its price in the text face. Decorative (the card names the fonts). */
function PairingSample({ theme, card, storeName, sample, large = false }: { theme: string; card: FontCard; storeName: string; sample: Sample | null; large?: boolean }) {
  const stacks = stacksOf(theme, card);
  const heading: CSSProperties = { fontFamily: stacks.heading };
  const text: CSSProperties = { fontFamily: stacks.text };
  return (
    <div aria-hidden="true" className={cn("min-w-0 rounded-lg border bg-background text-foreground", large ? "p-5" : "p-3")} style={text}>
      <p className={cn("truncate leading-tight", large ? "text-3xl sm:text-4xl" : "text-2xl", HEADING_CASE[theme])} style={heading} dir="auto">
        {storeName}
      </p>
      {sample === null ? (
        <div className="mt-2 grid gap-1.5">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/4" />
        </div>
      ) : (
        <>
          <p className={cn("mt-2 line-clamp-2", large ? "text-base" : "text-sm")} dir="auto">
            {sample.title}
          </p>
          {sample.price !== null ? <p className={cn("mt-0.5 font-semibold tabular-nums", large ? "text-base" : "text-sm")}>{formatRs(sample.price)}</p> : null}
          {large ? <p className="mt-3 text-sm leading-relaxed opacity-80">This is how longer text reads in your store: product details, delivery notes and your About page.</p> : null}
        </>
      )}
    </div>
  );
}

/**
 * S15 phase 10: the Fonts section of the Appearance tab. The theme's pairings as a radio group of cards (arrow keys move between them), each with a live sample
 * of the seller's own store name and first product; a larger preview of the selected one; "Use theme default"; and, below, the older device fonts. Choosing
 * only changes the draft: the page's save bar saves it (compare-and-set, audited), and the preview button shows the saved store.
 */
export function FontsSection({
  draft,
  change,
  changeLook,
  errors,
  theme,
  themeName,
  storeName,
  savedPairing,
}: DraftTabProps & { theme: string; themeName: string; storeName: string; savedPairing: DraftTabProps["draft"]["fontPairing"] }) {
  const cards = fontCards(theme);
  const selected = shownFontPairing(theme, draft.fontPairing);
  const selectedCard = cards.find((card) => card.id === selected) ?? cards[0]!;
  const sample = useSampleProduct();
  const deviceFont = draft.look.fontFamily !== "theme";
  const notice = fontPairingNotice(theme, themeName, savedPairing);
  const own = STORE_OWN_FONTS[theme] ?? STORE_OWN_FONTS.stiletto!;
  const sampleCss = storeFontSampleCss(theme);
  const error = errors["themeConfig.fontPairing"];
  const name = storeName.trim() === "" ? "Your store" : storeName;

  const choose = (id: FontCard["id"]) => {
    change({ fontPairing: id });
    // A device font wins over a pairing on the store; picking a pairing means the seller wants to see it.
    if (deviceFont) changeLook({ fontFamily: "theme" });
  };

  // The button goes away once the theme default is chosen, so the keyboard focus moves to the card it just chose instead of being lost.
  const chooseDefault = () => {
    choose("default");
    document.getElementById("font-pairing-default")?.focus();
  };

  return (
    <SectionCard
      title="Fonts"
      description={"The heading and text fonts of your store, chosen to suit " + themeName + ". Every choice keeps the same colours and stays readable."}
      headerAction={
        // Also offered when the theme does not have the chosen pairing: the default card already shows as chosen then, so this is how a seller settles on it.
        draft.fontPairing !== "default" ? (
          <Button type="button" variant="outline" className="min-h-11" onClick={chooseDefault}>
            Use theme default
          </Button>
        ) : null
      }
    >
      {/* The faces of this theme's pairings, for the samples only (a shopper's page declares its one pairing). */}
      {sampleCss !== "" && !/[<>]/.test(sampleCss) ? <style>{sampleCss}</style> : null}
      <div className={cn("grid gap-4", own.className)} data-testid="fonts-section">
        {notice ? <FormAlert tone="info">{notice}</FormAlert> : null}
        {deviceFont ? (
          <FormAlert tone="info">
            A device font ({FONT_LABELS[draft.look.fontFamily]}) is on, so shoppers see it instead of these fonts. Choosing a pairing below turns it off.
          </FormAlert>
        ) : null}
        {error ? <FormAlert tone="error">{error}</FormAlert> : null}

        <fieldset className="min-w-0">
          <legend className="sr-only">Font pairing</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {cards.map((card) => {
              const checked = card.id === selected;
              const inputId = "font-pairing-" + card.id;
              return (
                <label
                  key={card.id}
                  htmlFor={inputId}
                  className="relative flex min-h-11 min-w-0 cursor-pointer flex-col gap-3 rounded-xl border p-3 text-sm transition-colors duration-150 hover:border-foreground/30 has-[:checked]:border-primary-ink has-[:checked]:bg-primary/5 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring motion-reduce:transition-none"
                  data-testid="font-card"
                  data-pairing={card.id}
                >
                  <input id={inputId} type="radio" name="font-pairing" className="sr-only" value={card.id} checked={checked} onChange={() => choose(card.id)} aria-describedby={inputId + "-about"} />
                  <span className="flex items-start justify-between gap-2">
                    <span className="min-w-0">
                      <span className="block font-medium">{card.label}</span>
                      <span className="mt-1 inline-flex items-center rounded-full border px-2 py-0.5 text-xs text-muted-foreground">{card.id === "default" ? "Theme default" : card.mood}</span>
                    </span>
                    <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full border", checked && "border-primary-ink bg-primary text-primary-foreground")} aria-hidden="true">
                      {checked ? <Check className="size-4" /> : null}
                    </span>
                  </span>
                  <PairingSample theme={theme} card={card} storeName={name} sample={sample} />
                  <span id={inputId + "-about"} className="text-xs text-muted-foreground">
                    {card.description}
                  </span>
                </label>
              );
            })}
          </div>
          {sample !== null && !sample.real ? <p className="mt-2 text-xs text-muted-foreground">The product line is sample text. Once you add a product, its name and price appear here.</p> : null}
        </fieldset>

        <div className="grid gap-2">
          <p className="text-sm font-medium" id="font-preview-title">
            Preview: {selectedCard.id === "default" ? themeName + "'s own fonts" : selectedCard.label}
          </p>
          <div role="group" aria-labelledby="font-preview-title">
            <PairingSample theme={theme} card={selectedCard} storeName={name} sample={sample} large />
          </div>
          <p className="text-xs text-muted-foreground">Save, then use Preview store to see it on every page. Urdu text keeps its own Urdu font in every pairing.</p>
        </div>

        <details className="group rounded-xl border p-3 text-sm">
          <summary className="flex min-h-11 cursor-pointer items-center font-medium">Device fonts (nothing to download)</summary>
          <div className="pt-2">
            <Field id="os-font" label="Device font" error={errors["themeConfig.fontFamily"]} hint={"Off keeps the pairing above. A device font replaces it with a font already on the shopper's phone."}>
              <select id="os-font" className="h-11 w-full rounded-lg border bg-background px-3 text-sm" value={draft.look.fontFamily} onChange={(event) => changeLook({ fontFamily: event.target.value as typeof draft.look.fontFamily })}>
                {THEME_FONT_FAMILIES.map((family) => (
                  <option key={family} value={family}>
                    {family === "theme" ? "Off: use the pairing above" : FONT_LABELS[family]}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </details>
      </div>
    </SectionCard>
  );
}
