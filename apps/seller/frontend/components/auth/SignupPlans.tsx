"use client";

import { createContext, useContext, type ReactNode } from "react";
import { planLimitText, planPriceText, signupPlanNote, type SignupPlan } from "@/lib/signup-plans";

/** The plans read on the server for the sign-up page (app/signup/layout.tsx), handed to the client form without a second request. */
const SignupPlansContext = createContext<readonly SignupPlan[]>([]);

export function SignupPlansProvider({ plans, children }: { plans: readonly SignupPlan[]; children: ReactNode }) {
  return <SignupPlansContext.Provider value={plans}>{children}</SignupPlansContext.Provider>;
}

export function useSignupPlans(): readonly SignupPlan[] {
  return useContext(SignupPlansContext);
}

/**
 * Sprint 15 phase 9: what plan a new account is on, shown truthfully from the real plans. Every account starts on Free; the list shows each active plan's
 * name, price and its two limits a new seller cares about. Nothing is chosen here (there is no plan picker in sign-up): it informs, the choice is in Billing.
 */
export function SignupPlans() {
  const plans = useSignupPlans();
  return (
    <section aria-labelledby="signup-plans" className="mt-6 rounded-2xl border border-border bg-muted/30 p-4 text-sm">
      <h2 id="signup-plans" className="font-medium text-foreground">
        Plans
      </h2>
      <p className="mt-1 text-muted-foreground">{signupPlanNote(plans)}</p>
      {plans.length > 0 ? (
        <ul className="mt-3 flex flex-col divide-y divide-border">
          {plans.map((plan) => (
            <li key={plan.key} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 py-2 first:pt-0 last:pb-0">
              <span className="font-medium text-foreground">{plan.name}</span>
              <span className="tabular-nums text-foreground">{planPriceText(plan)}</span>
              <span className="w-full text-xs text-muted-foreground">{planLimitText(plan)}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
