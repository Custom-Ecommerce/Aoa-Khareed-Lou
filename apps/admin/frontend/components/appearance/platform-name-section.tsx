"use client";

import { PLATFORM_NAME_MAX_LENGTH, PLATFORM_NAME_MIN_LENGTH } from "@markaz/contracts/brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * The "Platform name" card of Settings, Appearance: the name the platform shows about itself (the website footer, titles and share cards, the seller portal and this
 * console, the e-mails). Legal pages, e-mail templates that were already saved and printed documents keep the name they were made with, so the card says so. It only
 * edits the page's draft (`value`, the text as typed); `error` is why it cannot be saved yet.
 */
export function PlatformNameSection({
  saved, defaultName, value, error, onChange, disabled, lastChanged,
}: { saved: string; defaultName: string; value: string; error: string | null; onChange: (text: string) => void; disabled: boolean; lastChanged: string }) {
  return (
    <section aria-labelledby="platform-name-heading" className="flex min-w-0 flex-col gap-4">
      <div>
        <h2 id="platform-name-heading" className="font-heading text-xl font-semibold">
          Platform name
        </h2>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
          The name shown in the website footer, in page titles and share cards, in the seller portal and this console, and in e-mails. The logo is a mark without a name, so it
          does not change. Legal pages, e-mail templates that were already saved and printed documents keep the name they were made with; edit those texts separately.
        </p>
      </div>
      <div className="flex max-w-xl flex-col gap-2">
        <Label htmlFor="platform-name-input">Platform name</Label>
        <Input
          id="platform-name-input"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          maxLength={PLATFORM_NAME_MAX_LENGTH + 20}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={error !== null}
          aria-describedby="platform-name-help"
          className="min-h-11"
        />
        <p id="platform-name-help" className={error !== null ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
          {error ?? `${PLATFORM_NAME_MIN_LENGTH} to ${PLATFORM_NAME_MAX_LENGTH} characters of plain text. Leading and trailing spaces are removed.`}
        </p>
        {saved !== defaultName && !disabled ? (
          <div>
            <Button type="button" variant="ghost" className="min-h-11" onClick={() => onChange(defaultName)}>
              Use {defaultName}
            </Button>
          </div>
        ) : null}
      </div>
      <p className="text-sm text-muted-foreground">{lastChanged}</p>
    </section>
  );
}
