"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { BackLink } from "@/components/dashboard/shared/BackLink";
import { FormField } from "@/components/dashboard/shared/FormField";
import { PageHeader } from "@/components/dashboard/shared/PageHeader";
import { SectionCard } from "@/components/dashboard/shared/SectionCard";
import { useStoreFetch } from "@/lib/hooks/use-store-fetch";
import { useStoreHref } from "@/lib/dashboard-context";
import { SUPPORT_LIMITS, createTicket, emptyTicketForm, ticketFormProblems, type TicketFormValues } from "@/lib/support";

/**
 * Sprint 7 (S7-B4): open a support ticket. The form checks the same limits as the backend before it sends anything.
 * Sprint 15 phase 9: a way back to the tickets, labelled fields with helper text and inline errors (shared FormField), the first wrong field gets focus, one
 * primary action.
 */
export default function NewTicketPage() {
  const storeFetch = useStoreFetch();
  const href = useStoreHref();
  const router = useRouter();
  const [values, setValues] = useState<TicketFormValues>(() => emptyTicketForm());
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (key: keyof TicketFormValues, value: string) => setValues((current) => ({ ...current, [key]: value }));

  function focusFirst(found: Record<string, string>) {
    const first = ["subject", "orderRef", "message"].find((key) => found[key]);
    if (first) document.getElementById(first === "orderRef" ? "ticket-order" : `ticket-${first}`)?.focus();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found = ticketFormProblems(values);
    setProblems(found);
    setFormError(null);
    if (Object.keys(found).length > 0) {
      focusFirst(found);
      return;
    }
    setBusy(true);
    const result = await createTicket(storeFetch, values);
    setBusy(false);
    if (!result.ok) {
      if (result.failure.field) {
        setProblems({ [result.failure.field]: result.failure.message });
        focusFirst({ [result.failure.field]: result.failure.message });
      } else setFormError(result.failure.message);
      return;
    }
    toast.success("Ticket sent. The team will answer here and by email.");
    router.push(href(`/support/${result.value.id}`));
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <BackLink href={href("/support")}>All tickets</BackLink>
      <PageHeader title="New ticket" description="Describe the problem. Include an order number if it is about an order." />
      <SectionCard className="max-w-2xl">
        <form onSubmit={submit} noValidate className="flex flex-col gap-5" aria-busy={busy}>
          <FormField id="ticket-subject" label="Subject" required error={problems.subject}>
            {(aria) => <Input {...aria} className="h-11" value={values.subject} maxLength={SUPPORT_LIMITS.subject.max} disabled={busy} onChange={(e) => set("subject", e.target.value)} />}
          </FormField>
          <FormField id="ticket-order" label="Order number" optional hint="As it is written on the order page." error={problems.orderRef}>
            {(aria) => <Input {...aria} className="h-11" value={values.orderRef} maxLength={SUPPORT_LIMITS.orderRef} disabled={busy} onChange={(e) => set("orderRef", e.target.value)} />}
          </FormField>
          <FormField
            id="ticket-message"
            label="Message"
            required
            hint={`Plain text. ${values.message.length.toLocaleString()} / ${SUPPORT_LIMITS.message.max.toLocaleString()} characters.`}
            error={problems.message}
          >
            {(aria) => <Textarea {...aria} rows={7} value={values.message} maxLength={SUPPORT_LIMITS.message.max} disabled={busy} onChange={(e) => set("message", e.target.value)} />}
          </FormField>
          {formError ? (
            <p role="alert" className="text-sm text-destructive">
              {formError}
            </p>
          ) : null}
          <Button type="submit" className="min-h-11 w-full sm:w-auto sm:self-start md:min-h-9" disabled={busy} aria-busy={busy}>
            {busy ? "Sending…" : "Send ticket"}
          </Button>
        </form>
      </SectionCard>
    </div>
  );
}
