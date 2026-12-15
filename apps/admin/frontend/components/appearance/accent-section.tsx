"use client";

import { Check } from "lucide-react";
import { THEMES, type ThemeId, type ThemeInfo } from "@markaz/design-tokens";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/** Five swatches of one mode, in the order background, foreground, primary, secondary, accent. The colours are the accent's own real tokens (packages/design-tokens). */
function SwatchRow({ label, colors }: { label: string; colors: readonly string[] }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-10 shrink-0 text-xs text-muted-foreground">{label}</span>
      <div className="flex overflow-hidden rounded-md border border-border" aria-hidden="true">
        {colors.map((color, index) => (
          <span key={index} className="h-6 w-8" style={{ backgroundColor: color }} />
        ))}
      </div>
    </div>
  );
}

function AccentCard({ theme, selected, current, disabled, onSelect }: { theme: ThemeInfo; selected: boolean; current: boolean; disabled: boolean; onSelect: () => void }) {
  return (
    <label
      className={cn(
        "relative flex cursor-pointer flex-col gap-3 rounded-xl border bg-card p-4 text-card-foreground transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
        selected ? "border-primary-ink ring-1 ring-primary-ink" : "border-border hover:border-input",
        disabled && "cursor-not-allowed opacity-70",
      )}
    >
      <input type="radio" name="platform-theme" value={theme.id} checked={selected} disabled={disabled} onChange={onSelect} className="sr-only" />
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-heading text-base font-semibold">{theme.label}</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{theme.description}</p>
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
      <div className="flex flex-col gap-1.5">
        <SwatchRow label="Light" colors={theme.preview.light} />
        <SwatchRow label="Dark" colors={theme.preview.dark} />
      </div>
    </label>
  );
}

/**
 * The "Accent" card of Settings, Appearance: the platform's default colour scheme. It only edits the page's draft; the console keeps its own accent (the user's cookie
 * or the saved platform default) until the page is saved.
 */
export function AccentSection({ saved, value, onChange, disabled, lastChanged }: { saved: ThemeId; value: ThemeId; onChange: (id: ThemeId) => void; disabled: boolean; lastChanged: string }) {
  return (
    <section aria-labelledby="accent-heading" className="flex min-w-0 flex-col gap-4">
      <h2 id="accent-heading" className="font-heading text-xl font-semibold">
        Accent
      </h2>
      <fieldset className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <legend className="sr-only">Platform accent</legend>
        {THEMES.map((theme) => (
          <AccentCard key={theme.id} theme={theme} selected={value === theme.id} current={saved === theme.id} disabled={disabled} onSelect={() => onChange(theme.id)} />
        ))}
      </fieldset>
      <p className="text-sm text-muted-foreground">{lastChanged}</p>
    </section>
  );
}
