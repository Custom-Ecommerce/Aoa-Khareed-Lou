import type { ReactNode } from "react";
import { AuthHeading } from "@/components/auth/AuthChrome";
import { AuthShell } from "@/components/auth/AuthShell";
import { Surface } from "@/components/shared/Surface";
import { tooManyAttemptsMessage } from "@/lib/retry-after";

/**
 * Sprint 4 EP-08: the card the forgot, reset, verify, invitation and unsubscribe pages share, in the same shell and style as /login.
 * Sprint 15 phase 9: the shared AuthHeading (centred h1 and intro, no all-caps eyebrow: the platform's name is in the shell's footer).
 */
export function AccountCard({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <AuthShell>
      {/* Every button in the card is a 44 px target (the pages keep `w-full`; the height is the card's rule). */}
      <Surface variant="clay" level={4} radius="3xl" className="w-full p-6 sm:p-8 [&_[data-slot=button]]:min-h-11">
        <AuthHeading title={title} intro={intro} />
        {children}
      </Surface>
    </AuthShell>
  );
}

export function FormAlert({ tone, id, children }: { tone: "error" | "success" | "info"; id?: string; children: ReactNode }) {
  const style =
    tone === "error"
      ? "border-destructive/30 bg-destructive/10 text-destructive"
      : tone === "success"
        ? "border-success/30 bg-success/10 text-success"
        : "border-border bg-muted/50 text-foreground";
  return (
    <div id={id} role={tone === "error" ? "alert" : "status"} aria-live="polite" className={`rounded-xl border px-4 py-3 text-sm ${style}`}>
      {children}
    </div>
  );
}

/** Reads { error, code, field } from a BFF error answer, and the wait from Retry-After on a 429. */
export async function readApiError(res: Response): Promise<{ message: string; code: string | null; field: string | null }> {
  const data = (await res.json().catch(() => null)) as { error?: unknown; code?: unknown; field?: unknown } | null;
  if (res.status === 429) {
    return { message: tooManyAttemptsMessage(res.headers.get("retry-after")), code: "RATE_LIMITED", field: null };
  }
  return {
    message: typeof data?.error === "string" ? data.error : "Something went wrong. Please try again.",
    code: typeof data?.code === "string" ? data.code : null,
    field: typeof data?.field === "string" ? data.field : null,
  };
}
