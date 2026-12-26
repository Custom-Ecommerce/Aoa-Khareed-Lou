import type { ComponentProps } from "react";
import { PasswordField } from "@/components/auth/PasswordField";

/** The password field with its own message under it, tied to the input for screen readers. */
export function PasswordFieldWithError({ error, ...field }: Omit<ComponentProps<typeof PasswordField>, "invalid" | "describedBy"> & { error?: string }) {
  return (
    <div className="grid gap-1.5">
      <PasswordField {...field} invalid={error !== undefined} describedBy={error ? field.id + "-error" : undefined} />
      {error ? (
        <p id={field.id + "-error"} className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
