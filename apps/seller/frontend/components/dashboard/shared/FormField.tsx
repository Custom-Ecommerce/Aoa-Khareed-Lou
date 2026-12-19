import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Sprint 15 phase 8: one labelled form field. A visible label (never a placeholder alone), helper text under the control, an inline error that replaces
 * nothing (the helper stays), and the ids that tie them together so a screen reader reads label, hint and error with the control.
 * The control is passed as a render function so it gets the ids to put on itself.
 */
export function FormField({
  id,
  label,
  hint,
  error,
  required,
  optional,
  className,
  children,
}: {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  optional?: boolean;
  className?: string;
  children: (aria: { id: string; "aria-describedby": string | undefined; "aria-invalid": true | undefined }) => ReactNode;
}) {
  const hintId = hint ? `${id}-hint` : null;
  const errorId = error ? `${id}-error` : null;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={id} className="flex items-center gap-1.5 text-sm font-medium leading-snug">
        {label}
        {required ? <span aria-hidden="true" className="text-destructive">*</span> : null}
        {optional ? <span className="text-xs font-normal text-muted-foreground">Optional</span> : null}
      </label>
      {children({ id, "aria-describedby": describedBy, "aria-invalid": error ? true : undefined })}
      {hint ? <p id={hintId ?? undefined} className="text-xs text-muted-foreground">{hint}</p> : null}
      {error ? <p id={errorId ?? undefined} role="alert" className="text-xs font-medium text-destructive">{error}</p> : null}
    </div>
  );
}
