"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import { AccentSection } from "@/components/appearance/accent-section";
import { PlatformFontSection } from "@/components/appearance/platform-font-section";
import { PlatformNameSection } from "@/components/appearance/platform-name-section";
import { SaveBar, type SaveMessage } from "@/components/appearance/save-bar";
import { WebsiteThemeSection } from "@/components/appearance/website-theme-section";
import { PageHeader } from "@/components/layout/PageContainer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { APPEARANCE_FIELD_LABEL, appearanceDiff, draftOf, lastChangedText, type AppearanceDraft } from "@/lib/appearance-draft";
import { ApiError, getPlatformAppearance, updatePlatformAppearance, type AdminPlatformAppearance } from "@/lib/api/client";
import { useAfterWrite } from "@markaz/web-query/react";
import { useAdminFetch } from "@/lib/hooks/use-admin-fetch";

/**
 * The form of Settings, Appearance. ONE form, ONE draft, ONE button: the cards only edit the draft, nothing is applied to this console (the user's own accent and font
 * choice in the account menu are not touched) and nothing is saved until "Save appearance", which sends only the fields that changed in one request. The backend
 * saves all of them or none.
 */
function AppearanceForm({ initial }: { initial: AdminPlatformAppearance }) {
  const router = useRouter();
  const [saved, setSaved] = useState<AdminPlatformAppearance>(initial);
  const [draft, setDraft] = useState<AppearanceDraft>(() => draftOf(initial));
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<SaveMessage | null>(null);
  const diff = useMemo(() => appearanceDiff(saved, draft), [saved, draft]);
  const dirty = diff.rows.length > 0;
  const editable = saved.canEdit && !saving;

  // Leaving the page with unsaved changes asks first (the browser's own question).
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function edit(change: Partial<AppearanceDraft>) {
    setDraft((current) => ({ ...current, ...change }));
    setMessage(null);
  }

  const wrote = useAfterWrite();

  async function save() {
    if (!saved.canEdit || !dirty || diff.nameError !== null) return;
    setSaving(true);
    setMessage(null);
    try {
      const next = await updatePlatformAppearance(diff.changes);
      const labels = (next.changed ?? diff.rows.map((row) => row.field)).map((field) => APPEARANCE_FIELD_LABEL[field].toLowerCase());
      setSaved(next);
      setDraft(draftOf(next));
      setMessage({
        kind: "success",
        text:
          labels.length === 0
            ? "Nothing needed saving: the saved appearance already matched."
            : `Appearance saved (${labels.join(", ")}). ${next.revalidated === false ? "The website picks it up within about a minute." : "The website has been refreshed."}`,
      });
      router.refresh();
    } catch (err) {
      setMessage({ kind: "error", text: err instanceof ApiError ? err.message : "The appearance could not be saved. Nothing was changed. Try again." });
    } finally {
      setSaving(false);
      wrote();
    }
  }

  return (
    <form
      className="flex min-w-0 flex-col gap-8"
      aria-label="Appearance"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      {!saved.canEdit ? (
        <p role="note" className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm">
          Only an owner can change the appearance. You can see what is in use and preview the website themes.
        </p>
      ) : null}
      <PlatformNameSection
        saved={saved.platformName.value}
        defaultName={saved.platformName.defaultName}
        value={draft.platformName}
        error={diff.nameError}
        onChange={(platformName) => edit({ platformName })}
        disabled={!editable}
        lastChanged={lastChangedText(saved.platformName, `No name has been saved yet; ${saved.platformName.defaultName}, the built-in name, is in use.`)}
      />
      <WebsiteThemeSection
        saved={saved.websiteTheme.value}
        value={draft.websiteTheme}
        accent={draft.accent}
        previews={saved.previews}
        onChange={(websiteTheme) => edit({ websiteTheme })}
        disabled={!editable}
        lastChanged={lastChangedText(saved.websiteTheme, "No website theme has been saved yet; Dusk, the default, is in use.")}
      />
      <AccentSection
        saved={saved.accent.value}
        value={draft.accent}
        onChange={(accent) => edit({ accent })}
        disabled={!editable}
        lastChanged={lastChangedText(saved.accent, "No accent has been saved yet; Claude, the default, is in use.")}
      />
      <PlatformFontSection
        saved={saved.font.value}
        value={draft.font}
        onChange={(font) => edit({ font })}
        disabled={!editable}
        lastChanged={lastChangedText(saved.font, "No font pairing has been saved yet; Playfair Display, the default, is in use.")}
      />
      {saved.canEdit ? (
        <SaveBar
          rows={diff.rows}
          blocked={diff.nameError !== null}
          saving={saving}
          message={message}
          onDiscard={() => {
            setDraft(draftOf(saved));
            setMessage(null);
          }}
        />
      ) : null}
    </form>
  );
}

function AppearanceSkeleton() {
  return (
    <div className="flex flex-col gap-8" aria-busy="true" aria-label="Loading the appearance settings">
      <Skeleton className="h-40 w-full max-w-xl rounded-xl" />
      <Skeleton className="h-80 w-full rounded-xl" />
      <Skeleton className="h-36 w-full rounded-xl" />
    </div>
  );
}

/** /settings/appearance: the platform name, the website theme, and the default accent and font pairing. A user's own choice (in the account menu) still wins for that user. */
export function AppearanceView() {
  const { data, error, refetch } = useAdminFetch((signal) => getPlatformAppearance(signal), [], { kind: "adminForm", name: "appearance" });

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader
        title="Appearance"
        description="The platform name, the website theme of the marketing site, and the default accent and font pairing of the seller portal, this console and the marketing site. Seller stores keep their own storefront themes. Anyone can still pick another accent or font for themselves from their account menu. Change what you like, then save everything once."
      />
      {data !== null ? (
        <AppearanceForm initial={data} />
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
        <AppearanceSkeleton />
      )}
    </div>
  );
}
