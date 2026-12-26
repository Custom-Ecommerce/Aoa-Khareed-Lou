"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { PasswordFieldWithError } from "@/components/auth/PasswordFieldWithError";
import { AccountCard, FormAlert, readApiError } from "@/components/auth/AccountCard";
import { Button } from "@/components/ui/button";
import { NEW_PASSWORD_MAX, newPasswordProblem } from "@/lib/new-password";

type State = { kind: "form" } | { kind: "done" } | { kind: "expired" };

function ResetForm() {
  const token = useSearchParams().get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ password?: string; confirm?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState<State>(token === "" ? { kind: "expired" } : { kind: "form" });
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const errors: { password?: string; confirm?: string } = {};
    const problem = newPasswordProblem(password);
    if (problem !== null) errors.password = problem;
    if (confirm !== password) errors.confirm = "The two passwords are not the same.";
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setBusy(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      if (res.ok) {
        setState({ kind: "done" });
        return;
      }
      const refused = await readApiError(res);
      if (refused.code === "TOKEN_INVALID") setState({ kind: "expired" });
      else if (refused.field === "password") setFieldErrors({ password: refused.message });
      else setError(refused.message);
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (state.kind === "done") {
    return (
      <AccountCard title="Password changed" intro="Your new password works now. Every other device was signed out.">
        <Button render={<Link href="/login" />} size="lg" className="w-full">
          Sign in
        </Button>
      </AccountCard>
    );
  }

  if (state.kind === "expired") {
    return (
      <AccountCard title="This link has expired" intro="Reset links work once and for 30 minutes. Ask for a new one.">
        <Button render={<Link href="/forgot-password" />} size="lg" className="w-full">
          Send a new link
        </Button>
      </AccountCard>
    );
  }

  return (
    <AccountCard title="Choose a new password" intro="At least 8 characters. You will be signed out on every other device.">
      <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate>
        <PasswordFieldWithError id="password" label="New password" autoComplete="new-password" value={password} onChange={setPassword} maxLength={NEW_PASSWORD_MAX} error={fieldErrors.password} />
        <PasswordFieldWithError id="confirm" label="Repeat the new password" autoComplete="new-password" value={confirm} onChange={setConfirm} maxLength={NEW_PASSWORD_MAX} error={fieldErrors.confirm} />
        {error ? <FormAlert tone="error">{error}</FormAlert> : null}
        <Button type="submit" size="lg" className="w-full" disabled={busy} aria-busy={busy}>
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
          {busy ? "Saving…" : "Save the new password"}
        </Button>
      </form>
    </AccountCard>
  );
}

/** EP-08.US01.T03. useSearchParams needs a Suspense boundary for the static prerender, as on /login. */
export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetForm />
    </Suspense>
  );
}
