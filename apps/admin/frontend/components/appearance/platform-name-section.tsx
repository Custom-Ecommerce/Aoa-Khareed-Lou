"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import { toast } from "sonner";
import { PLATFORM_NAME_MAX_LENGTH, PLATFORM_NAME_MIN_LENGTH, parsePlatformName } from "@markaz/contracts/brand";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, getPlatformName, updatePlatformName, type AdminPlatformName } from "@/lib/api/client";
import { useAdminFetch } from "@/lib/hooks/use-admin-fetch";

function PlatformNameForm({ initial }: { initial: AdminPlatformName }) {
  const router = useRouter();
  const [saved, setSaved] = useState<AdminPlatformName>(initial);
  const [value, setValue] = useState(initial.name);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const parsed = parsePlatformName(value);
  const dirty = parsed.ok ? parsed.name !== saved.name : value !== saved.name;
  const invalid = !parsed.ok && value !== saved.name;

  async function save() {
    if (!parsed.ok) return;
    setSaving(true);
    setProblem(null);
    try {
      const next = await updatePlatformName(parsed.name);
      setSaved(next);
      setValue(next.name);
      toast.success(next.revalidated === false ? "Platform name saved. The website picks it up within about a minute." : "Platform name saved. The website has been refreshed.");
      router.refresh();
    } catch (err) {
      setProblem(err instanceof ApiError ? err.message : "The platform name could not be saved. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      className="flex max-w-xl flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (dirty && parsed.ok && saved.canEdit) void save();
      }}
    >
      {!saved.canEdit ? (
        <p role="note" className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm">
          Only an owner can change the platform name. You can see which name is in use.
        </p>
      ) : null}
      <div className="flex flex-col gap-2">
        <Label htmlFor="platform-name-input">Platform name</Label>
        <Input
          id="platform-name-input"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          disabled={!saved.canEdit || saving}
          maxLength={PLATFORM_NAME_MAX_LENGTH + 20}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={invalid}
          aria-describedby="platform-name-help"
          className="min-h-11"
        />
        <p id="platform-name-help" className={invalid ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
          {invalid && !parsed.ok ? parsed.message : `${PLATFORM_NAME_MIN_LENGTH} to ${PLATFORM_NAME_MAX_LENGTH} characters of plain text. Leading and trailing spaces are removed.`}
        </p>
      </div>

      {problem !== null ? (
        <p role="alert" className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
          {problem}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" className="min-h-11" disabled={!saved.canEdit || !dirty || !parsed.ok || saving}>
          {saving ? "Saving…" : "Save name"}
        </Button>
        {dirty && saved.canEdit ? (
          <Button type="button" variant="outline" className="min-h-11" onClick={() => setValue(saved.name)} disabled={saving}>
            Discard
          </Button>
        ) : null}
        {saved.name !== saved.defaultName && saved.canEdit ? (
          <Button type="button" variant="ghost" className="min-h-11" onClick={() => setValue(saved.defaultName)} disabled={saving}>
            Use {saved.defaultName}
          </Button>
        ) : null}
      </div>
      <p className="text-sm text-muted-foreground">
        {saved.isDefault
          ? `No name has been saved yet; ${saved.defaultName}, the built-in name, is in use.`
          : saved.updatedAt !== null
            ? `Last changed ${new Date(saved.updatedAt).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" })}${saved.updatedBy !== null ? " by " + saved.updatedBy : ""}.`
            : ""}
      </p>
    </form>
  );
}

/**
 * The "Platform name" card of Settings, Appearance: the name the platform shows about itself (the website footer, titles and share cards, the seller portal and this
 * console, the e-mails). Legal pages, e-mail templates that were already saved and printed documents keep the name they were made with, so the card says so.
 */
export function PlatformNameSection() {
  const { data, error, refetch } = useAdminFetch((signal) => getPlatformName(signal), []);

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
      {data !== null ? (
        <PlatformNameForm initial={data} />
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
        <Skeleton className="h-40 w-full max-w-xl rounded-xl" aria-busy="true" aria-label="Loading the platform name" />
      )}
    </section>
  );
}
