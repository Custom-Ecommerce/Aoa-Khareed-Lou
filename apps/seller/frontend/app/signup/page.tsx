"use client";

import { useState, useMemo, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Mail, User, Loader2 } from "lucide-react";
import { announceSignedIn } from "@markaz/web-query";
import { COOKIES_BLOCKED_MESSAGE, cookiesBlocked } from "@markaz/web-query";
import { passwordWeakness } from "@markaz/contracts/password-rules";
import { FormAlert } from "@/components/auth/AccountCard";
import { AuthHeading } from "@/components/auth/AuthChrome";
import { AuthShell } from "@/components/auth/AuthShell";
import { PasswordField } from "@/components/auth/PasswordField";
import { SignupPlans } from "@/components/auth/SignupPlans";
import { Surface } from "@/components/shared/Surface";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { inviteLoginHref, inviteTokenFromSearch, nextAfterAuth, signupInviteFrom, signupWords, type SignupInvite } from "@/lib/invite-view";
import { refCookie, refFromSearch, signupRef } from "@/lib/referral-cookie";
import { tooManyAttemptsMessage } from "@/lib/retry-after";
import { signupErrorFrom, signupFormProblem } from "@/lib/signup-form";

/** Simple advisory strength: 0 = weak, 1 = fair, 2 = strong. */
function passwordStrength(pw: string): 0 | 1 | 2 {
  if (pw.length < 6 || passwordWeakness(pw) !== null) return 0;
  const checks = [/[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length;
  if (pw.length >= 10 && checks >= 2) return 2;
  if (pw.length >= 8 || checks >= 1) return 1;
  return 0;
}

const STRENGTH_LABEL = ["Weak", "Fair", "Strong"] as const;
const STRENGTH_COLOR = [
  "bg-destructive",
  "bg-warning",
  "bg-success",
] as const;

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  // SB-F1: opened from a staff invite, the page takes the invited address (read only) and the store's name from the same lookup the invite page uses.
  const [invite, setInvite] = useState<(SignupInvite & { token: string }) | null>(null);

  const strength = useMemo(() => passwordStrength(password), [password]);

  // S8-B5: remember ?ref= for 7 days, so it survives a detour through email. The server clears it once the account is made.
  useEffect(() => {
    const code = refFromSearch(window.location.search);
    if (code !== null) document.cookie = refCookie(code, window.location.protocol === "https:");
  }, []);

  useEffect(() => {
    const token = inviteTokenFromSearch(window.location.search);
    if (token === null) return;
    void (async () => {
      try {
        const res = await fetch("/api/team/invite?token=" + encodeURIComponent(token), { cache: "no-store" });
        const found = res.ok ? signupInviteFrom(await res.json()) : null;
        if (found === null) return;
        setInvite({ ...found, token });
        setEmail(found.email);
      } catch {
        // The lookup is a help: without it this is an ordinary signup, and the invite page still checks everything.
      }
    })();
  }, []);

  const words = signupWords(invite);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    // BUG-S16-002: say what is wrong before sending, in plain words.
    const problem = signupFormProblem({ name, email, password });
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
      // Account only — the first store is created after login at /stores/new.
      const ref = signupRef(window.location.search, document.cookie);
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, name, ...(ref === null ? {} : { ref }) }),
      });
      const data = await res.json();
      if (res.status === 429) {
        setErrorMessage(tooManyAttemptsMessage(res.headers.get("retry-after")));
        return;
      }
      if (!res.ok) {
        setErrorMessage(signupErrorFrom(data));
        return;
      }

      // S12-B8: the new account's session replaced the old one for every tab of this browser.
      announceSignedIn(data?.user?.id);
      // S8-B2: an invitee who came from the accept-invite page returns to it; anything else goes to the dashboard.
      router.push(nextAfterAuth(window.location.search));
      router.refresh();
    } catch {
      setErrorMessage("Could not reach the server. Check your connection and try again.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <AuthShell>
      <Surface variant="clay" level={4} radius="3xl" className="w-full p-6 sm:p-8">
        <AuthHeading title={words.title} intro={<span className="break-words">{words.text}</span>} />

        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <div className="grid gap-1.5">
            <Label htmlFor="name" className="text-sm font-medium">
              Your name
            </Label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                id="name"
                name="name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-11 pl-10"
                required
              />
            </div>
          </div>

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
                autoComplete="email"
                inputMode="email"
                autoCapitalize="none"
                spellCheck={false}
                value={email}
                placeholder="you@example.com"
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 pl-10 read-only:bg-muted"
                required
                readOnly={invite !== null}
                aria-invalid={errorMessage ? true : undefined}
                aria-describedby={invite === null ? (errorMessage ? "signup-error" : undefined) : "email-invited"}
              />
            </div>
            {invite === null ? null : (
              <p id="email-invited" className="text-xs text-muted-foreground">
                This is the address your invitation was sent to.
              </p>
            )}
          </div>

          <div className="grid gap-1.5">
            <PasswordField
              id="password"
              autoComplete="new-password"
              value={password}
              onChange={setPassword}
              invalid={errorMessage !== null}
              describedBy="password-hint password-strength"
            />
            <p id="password-hint" className="text-xs text-muted-foreground">
              At least 8 characters.
            </p>
            {/* Strength indicator: advisory, on this device only (blueprint 3.4). */}
            <div id="password-strength" className="flex min-h-4 items-center gap-2" aria-live="polite">
              {password ? (
                <>
                  <div className="flex flex-1 gap-1" aria-hidden="true">
                    {[0, 1, 2].map((i) => (
                      <div key={i} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${i <= strength ? STRENGTH_COLOR[strength] : "bg-muted"}`} />
                    ))}
                  </div>
                  <span className="text-xs text-muted-foreground">Strength: {STRENGTH_LABEL[strength]}</span>
                </>
              ) : null}
            </div>
          </div>

          {errorMessage ? (
            <FormAlert tone="error" id="signup-error">
              {errorMessage}
            </FormAlert>
          ) : null}

          <Button type="submit" size="lg" className="h-11 w-full" disabled={isLoading} aria-busy={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                <span>Creating account…</span>
              </>
            ) : (
              "Create account"
            )}
          </Button>
        </form>

        {invite === null ? <SignupPlans /> : null}

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link
            href={invite === null ? "/login" : inviteLoginHref(invite.token)}
            className="inline-flex min-h-11 items-center font-medium text-primary-ink underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
        </p>
      </Surface>
    </AuthShell>
  );
}
