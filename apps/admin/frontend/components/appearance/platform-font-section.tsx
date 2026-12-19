"use client";

import { Check } from "lucide-react";
import { FONT_PAIRINGS, FONT_SAMPLE, type FontId, type FontPairing } from "@markaz/design-tokens";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/**
 * One pairing, shown in its own faces: [data-font-sample] gives this box the pairing's font tokens without changing the page around it. This page is the one place
 * that asks the browser for all five pairings' files.
 */
function FontCard({ pairing, selected, current, disabled, onSelect }: { pairing: FontPairing; selected: boolean; current: boolean; disabled: boolean; onSelect: () => void }) {
  return (
    <label
      className={cn(
        "relative flex min-w-0 cursor-pointer flex-col gap-3 rounded-xl border bg-card p-4 text-card-foreground transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
        selected ? "border-primary-ink ring-1 ring-primary-ink" : "border-border hover:border-input",
        disabled && "cursor-not-allowed opacity-70",
      )}
    >
      <input type="radio" name="platform-font" value={pairing.id} checked={selected} disabled={disabled} onChange={onSelect} className="sr-only" />
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-base font-semibold">{pairing.label}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{pairing.description}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          {current ? <Badge variant="secondary">Current</Badge> : null}
          {selected && !current ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-primary-ink">
              <Check className="size-3.5" aria-hidden="true" /> Selected
            </span>
          ) : null}
        </div>
      </div>
      <div data-font-sample={pairing.id} className="flex min-w-0 flex-col gap-1.5 border-t border-border pt-3 font-sans">
        <p className="font-display text-3xl leading-tight" style={{ fontWeight: pairing.scale.headingWeight, letterSpacing: pairing.scale.headingTracking }}>
          {FONT_SAMPLE.heading}
        </p>
        <p className="text-sm text-muted-foreground" style={{ lineHeight: pairing.scale.textLeading }}>
          {FONT_SAMPLE.body}
        </p>
        <p className="text-lg font-semibold tabular-nums">{FONT_SAMPLE.price}</p>
        <p lang="ur" dir="rtl" className="text-right text-base leading-loose">
          {FONT_SAMPLE.urdu}
        </p>
      </div>
    </label>
  );
}

/**
 * The "Font pairing" card of Settings, Appearance: the default heading and text faces for everyone who has not picked their own. It only edits the page's draft;
 * the samples are drawn in each pairing's own faces whatever the console itself uses.
 */
export function PlatformFontSection({ saved, value, onChange, disabled, lastChanged }: { saved: FontId; value: FontId; onChange: (id: FontId) => void; disabled: boolean; lastChanged: string }) {
  return (
    <section aria-labelledby="platform-font-heading" className="flex min-w-0 flex-col gap-4">
      <div>
        <h2 id="platform-font-heading" className="font-heading text-xl font-semibold">
          Font pairing
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">One face for headings and one for text, used with any accent.</p>
      </div>
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="sr-only">Platform font pairing</legend>
        {FONT_PAIRINGS.map((pairing) => (
          <FontCard key={pairing.id} pairing={pairing} selected={value === pairing.id} current={saved === pairing.id} disabled={disabled} onSelect={() => onChange(pairing.id)} />
        ))}
      </fieldset>
      <p className="text-sm text-muted-foreground">{lastChanged}</p>
    </section>
  );
}
