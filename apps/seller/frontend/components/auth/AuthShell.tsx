import type { ReactNode } from "react";
import { AuthFooter, AuthLogo } from "./AuthChrome";
import { ThemeToggle } from "@/components/shared/ThemeToggle";

/**
 * AuthShell: the frame of the sign-in, sign-up, password, verification, invitation and unsubscribe pages.
 * Sprint 15 phase 9: calm and focused. One column: the logo mark on top (no wordmark: the platform's name is in the small footer), the card, the footer.
 * No moving background and no side panel. The page scrolls (min-h-dvh), so a long form fits a 320 px phone and a phone keyboard never hides the button.
 * Server component: only the theme switch hydrates.
 */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col bg-background">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-primary/8 to-transparent" />
      <div className="relative z-10 flex justify-end px-4 pt-4 sm:px-6">
        <ThemeToggle />
      </div>
      <main className="relative z-10 flex flex-1 flex-col items-center px-4 pb-10 sm:px-6">
        <AuthLogo />
        <div className="mt-6 w-full max-w-md">{children}</div>
      </main>
      <AuthFooter />
    </div>
  );
}
