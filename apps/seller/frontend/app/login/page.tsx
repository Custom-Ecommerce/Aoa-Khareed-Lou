"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Mail, Loader2 } from "lucide-react";
import { announceSignedIn } from "@markaz/web-query";
import { COOKIES_BLOCKED_MESSAGE, cookiesBlocked } from "@markaz/web-query";
import { AuthHeading } from "@/components/auth/AuthChrome";
import { AuthShell } from "@/components/auth/AuthShell";
import { FormAlert } from "@/components/auth/AccountCard";
import { PasswordField } from "@/components/auth/PasswordField";
import { Surface } from "@/components/shared/Surface";
import { usePlatformName } from "@/components/shared/PlatformName";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { nextAfterAuth } from "@/lib/invite-view";
import { loginFormProblem } from "@/lib/login-form";
import { tooManyAttemptsMessage } from "@/lib/retry-after";

/**
 * The seller sign-in. Sprint 15 phase 9: the calm auth frame (logo mark on top, the name in the footer), one primary action, the shared password field
 * (show/hide with the keyboard, `current-password` for password managers). The error text is the server's own answer, unchanged: the same message for a
 * wrong email and a wrong password (no account enumeration). The form posts with JavaScript, as before.
 */
function LoginForm() {
  const router = useRouter();
  const platformName = usePlatformName();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const problem = loginFormProblem({ email, password });
    if (problem !== null) {
      setErrorMessage(problem);
      return;
    }
    if (cookiesBlocked()) {
      setErrorMessage(COOKIES_BLOCKED_MESSAGE);
      return;
    }
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (res.status === 429) {
        setErrorMessage(tooManyAttemptsMessage(res.headers.get("retry-after")));
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data?.error ?? "Invalid email or password.");
        return;
      }

      // S12-B8: another tab may still show the account that was signed in before; it forgets what it holds at once.
      announceSignedIn(data?.user?.id);
      // ── API contract unchanged ──
      // S8-B2: an invitee who came from the accept-invite page returns to it; anything else goes to the dashboard.
      router.push(nextAfterAuth(window.location.search));
      router.refresh();
    } catch {
      setErrorMessage("Could not reach the server. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <AuthShell>
      <Surface variant="clay" level={4} radius="3xl" className="w-full p-6 sm:p-8">
        {/* Only this notice reads the address, so the form itself is in the first HTML (no blank page until scripts run). */}
        <Suspense fallback={null}>
          <SessionExpiredNotice />
        </Suspense>

        <AuthHeading title="Welcome back" intro={`Sign in to your ${platformName} account.`} />

        <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate aria-busy={isLoading}>
          <div className="grid gap-1.5">
            <Label htmlFor="email" className="text-sm font-medium">
              Email
            </Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                id="email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                placeholder="you@example.com"
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 pl-10"
                required
                aria-invalid={errorMessage ? true : undefined}
                aria-describedby={errorMessage ? "login-error" : undefined}
              />
            </div>
          </div>

          <div className="grid gap-1">
            <PasswordField id="password" value={password} onChange={setPassword} autoComplete="current-password" invalid={errorMessage !== null} describedBy={errorMessage ? "login-error" : undefined} />
            {/* Sprint 4 EP-08.US01.T03 */}
            <Link href="/forgot-password" className="ml-auto inline-flex min-h-11 items-center text-sm font-medium text-primary-ink underline-offset-4 hover:underline">
              Forgot password?
            </Link>
          </div>

          {errorMessage ? (
            <div id="login-error">
              <FormAlert tone="error">{errorMessage}</FormAlert>
            </div>
          ) : null}

          <Button type="submit" className="h-11 w-full" disabled={isLoading} aria-busy={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>Signing in…</span>
              </>
            ) : (
              "Sign in"
            )}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-muted-foreground">
          New here?{" "}
          <Link href="/signup" className="inline-flex min-h-11 items-center font-medium text-primary-ink underline-offset-4 hover:underline">
            Create an account
          </Link>
        </p>
      </Surface>
    </AuthShell>
  );
}

/** Blueprint §3.3: ?error=unauthorized comes from the middleware when a session ran out. `useSearchParams()` sits under its own Suspense boundary. */
function SessionExpiredNotice() {
  const searchParams = useSearchParams();
  if (searchParams.get("error") !== "unauthorized") return null;
  return (
    <div className="mb-6">
      <FormAlert tone="info">Your session expired. Please sign in again.</FormAlert>
    </div>
  );
}

export default function DashboardLoginPage() {
  return <LoginForm />;
}
