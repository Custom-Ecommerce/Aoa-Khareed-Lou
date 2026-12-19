import type { ReactNode } from "react";
import { SignupPlansProvider } from "@/components/auth/SignupPlans";
import { PAYLOAD_API_URL } from "@/lib/proxy";
import { signupPlansFrom, type SignupPlan } from "@/lib/signup-plans";

/**
 * Sprint 15 phase 9: reads the active plans for the sign-up page on the server, from the seller backend's public plans endpoint (no session, cached a
 * minute, the same read as the marketing pricing page). Any failure is an empty list: the page then says only that every account starts on Free.
 */
async function loadPlans(): Promise<SignupPlan[]> {
  try {
    const res = await fetch(`${PAYLOAD_API_URL}/api/storefront/v1/plans`, { headers: { accept: "application/json" }, next: { revalidate: 60 }, signal: AbortSignal.timeout(4000) });
    return res.ok ? signupPlansFrom(await res.json()) : [];
  } catch {
    return [];
  }
}

export default async function SignupLayout({ children }: { children: ReactNode }) {
  return <SignupPlansProvider plans={await loadPlans()}>{children}</SignupPlansProvider>;
}
