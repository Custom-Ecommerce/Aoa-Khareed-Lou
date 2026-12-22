"use client";

import type { ListEnvelope as PayloadFindResponse } from "@markaz/api-compat";
import { useStoreFetch } from "@/lib/hooks/use-store-fetch";
import { useState } from "react";

import { useStoreQuery } from "@/lib/hooks/use-dashboard-fetch";
import { RefreshButton } from "@/components/dashboard/shared/RefreshButton";
import { PageHeader } from "@/components/dashboard/shared/PageHeader";
import { SectionCard } from "@/components/dashboard/shared/SectionCard";
import { StatusBadge } from "@/components/dashboard/shared/StatusBadge";
import { DataTable } from "@/components/dashboard/shared/DataTable";
import { TableSkeleton } from "@/components/dashboard/shared/TableSkeleton";
import { ErrorState } from "@/components/dashboard/shared/ErrorState";
import { FormField } from "@/components/dashboard/shared/FormField";
import { ROW_MENU_ITEM, RowMenu } from "@/components/dashboard/shared/RowMenu";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Archive, Pencil, Plus, Power, RotateCcw } from "lucide-react";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface DiscountDoc {
  id: string;
  code: string;
  type: string;
  value: number;
  minOrderAmount?: number | null;
  maxUses?: number | null;
  usedCount: number;
  startDate?: string | null;
  endDate?: string | null;
  isActive: boolean;
  archivedAt?: string | null;
}

const EMPTY_FORM = { code: "", type: "percentage", value: "", minOrderAmount: "", maxUses: "", startDate: "", endDate: "" };
type FormState = typeof EMPTY_FORM;

const isRetired = (d: DiscountDoc): boolean => d.type !== "percentage" && d.type !== "fixed_amount";

function valueLabel(d: DiscountDoc): string {
  if (d.type === "percentage") return `${d.value}% off`;
  if (d.type === "fixed_amount") return `Rs. ${d.value.toLocaleString("en-PK")} off`;
  return "Old type, not accepted at checkout";
}

function usedLabel(d: DiscountDoc): string {
  return typeof d.maxUses === "number" ? `${d.usedCount} / ${d.maxUses}` : `${d.usedCount} used`;
}

/** The yyyy-mm-dd a date input needs, in the seller's own timezone. */
function toDayInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function datesLabel(d: DiscountDoc): string {
  if (!d.startDate && !d.endDate) return "Any time";
  return `${d.startDate ? toDayInput(d.startDate) : "Now"} to ${d.endDate ? toDayInput(d.endDate) : "no end"}`;
}

/** A code runs from the start of its first day to the end of its last, in the seller's own timezone. */
const dayStart = (day: string): string | null => (day ? new Date(`${day}T00:00:00`).toISOString() : null);
const dayEnd = (day: string): string | null => (day ? new Date(`${day}T23:59:59.999`).toISOString() : null);

const optionalNumber = (text: string): number | null => (text.trim() === "" ? null : Number(text));

function errorText(body: unknown, fallback: string): string {
  const data = body as { issues?: Array<{ message?: string }>; errors?: Array<{ message?: string }>; error?: unknown } | null;
  return data?.issues?.[0]?.message ?? data?.errors?.[0]?.message ?? (typeof data?.error === "string" ? data.error : fallback);
}

export default function DashboardDiscountsPage() {
  const storeFetch = useStoreFetch();
  const active = useStoreQuery<PayloadFindResponse<DiscountDoc>>("discounts", "/api/dashboard/discounts");
  const archived = useStoreQuery<PayloadFindResponse<DiscountDoc>>("discounts", "/api/dashboard/discounts?archived=true");
  const discounts = active.data?.docs ?? [];
  const archivedDiscounts = archived.data?.docs ?? [];

  const [actionError, setActionError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<DiscountDoc | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const reload = () => {
    active.refetch();
    archived.refetch();
  };

  const field = (name: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const { value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
  };

  function openNew() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setShowForm(true);
  }

  function openEdit(discount: DiscountDoc) {
    setEditing(discount);
    setForm({
      code: discount.code,
      type: discount.type,
      value: String(discount.value),
      minOrderAmount: discount.minOrderAmount == null ? "" : String(discount.minOrderAmount),
      maxUses: discount.maxUses == null ? "" : String(discount.maxUses),
      startDate: toDayInput(discount.startDate),
      endDate: toDayInput(discount.endDate),
    });
    setFormError(null);
    setShowForm(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    const shared = {
      value: Number(form.value),
      minOrderAmount: optionalNumber(form.minOrderAmount),
      maxUses: optionalNumber(form.maxUses),
      startDate: dayStart(form.startDate),
      endDate: dayEnd(form.endDate),
    };
    try {
      const res = await storeFetch(editing ? `/api/dashboard/discounts/${editing.id}` : "/api/dashboard/discounts", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editing ? shared : { ...shared, code: form.code.trim().toUpperCase(), type: form.type }),
      });
      const data: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        setFormError(errorText(data, "Could not save this code."));
        return;
      }
      setShowForm(false);
      reload();
    } catch {
      setFormError("Could not reach the backend. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function patch(discount: DiscountDoc, body: Record<string, unknown>) {
    setActionError(null);
    try {
      const res = await storeFetch(`/api/dashboard/discounts/${discount.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        setActionError(errorText(await res.json().catch(() => null), "Could not update this code."));
        return;
      }
      reload();
    } catch {
      setActionError("Could not reach the backend. Please try again.");
    }
  }

  const codeColumn = {
    header: "Code",
    render: (d: DiscountDoc) => (
      <div className="min-w-0">
        <p className="font-mono font-medium break-all">{d.code}</p>
        <p className="text-xs text-muted-foreground">{valueLabel(d)}</p>
      </div>
    ),
  };
  const minimumColumn = {
    header: "Min order",
    className: "hidden md:table-cell",
    render: (d: DiscountDoc) => (d.minOrderAmount ? `Rs. ${d.minOrderAmount.toLocaleString("en-PK")}` : "None"),
  };
  const datesColumn = { header: "Dates", className: "hidden lg:table-cell", render: (d: DiscountDoc) => datesLabel(d) };
  const usedColumn = { header: "Used", render: (d: DiscountDoc) => <span className="tabular-nums whitespace-nowrap">{usedLabel(d)}</span> };

  const columns = [
    codeColumn,
    minimumColumn,
    datesColumn,
    usedColumn,
    {
      header: "Active",
      className: "hidden sm:table-cell",
      render: (d: DiscountDoc) => <StatusBadge status={d.isActive ? "active" : "unset"} />,
    },
    {
      header: "",
      render: (d: DiscountDoc) => (
        <div className="flex items-center justify-end gap-1">
          {!isRetired(d) && (
            <Button variant="outline" className="h-11 md:h-9" onClick={() => openEdit(d)} aria-label={`Edit ${d.code}`}>
              <Pencil aria-hidden="true" /> Edit
            </Button>
          )}
          <RowMenu label={`More actions for ${d.code}`}>
            <DropdownMenuItem className={ROW_MENU_ITEM} onClick={() => patch(d, { isActive: !d.isActive })}>
              <Power aria-hidden="true" /> {d.isActive ? "Deactivate" : "Activate"}
            </DropdownMenuItem>
            <DropdownMenuItem className={ROW_MENU_ITEM} onClick={() => patch(d, { archived: true })}>
              <Archive aria-hidden="true" /> Archive
            </DropdownMenuItem>
          </RowMenu>
        </div>
      ),
    },
  ];

  const archivedColumns = [
    codeColumn,
    usedColumn,
    {
      header: "",
      render: (d: DiscountDoc) => (
        <div className="flex justify-end">
          <Button variant="outline" className="h-11 md:h-9" onClick={() => patch(d, { archived: false })} aria-label={`Restore ${d.code}`}>
            <RotateCcw aria-hidden="true" /> Restore
          </Button>
        </div>
      ),
    },
  ];

  const pageError = active.error || archived.error || actionError;

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader title="Discounts" description="Codes shoppers type at checkout. Turn one off any time; past orders keep the discount they got.">
        <RefreshButton />
        <Button className="h-11 md:h-9" onClick={openNew}>
          <Plus aria-hidden="true" /> New discount code
        </Button>
      </PageHeader>

      {actionError ? <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{actionError}</p> : null}

      {active.loading ? (
        <TableSkeleton rows={4} withToolbar={false} label="Loading your discount codes" />
      ) : active.error || archived.error ? (
        <ErrorState message={active.error || archived.error || "Could not load your discount codes."} onRetry={reload} />
      ) : discounts.length === 0 ? (
        <EmptyState
          title="No discount codes yet"
          description="Create a code to run a promotion, for example 10% off a first order."
          action={<Button className="h-11 md:h-9" onClick={openNew}><Plus aria-hidden="true" /> Create a discount code</Button>}
        />
      ) : (
        <SectionCard noPadding>
          <DataTable data={discounts} columns={columns} keyExtractor={(d) => d.id} stickyHeader caption="Discount codes" />
        </SectionCard>
      )}

      {archivedDiscounts.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold">Archived</h2>
          <p className="text-xs text-muted-foreground">These codes no longer work. Past orders keep their discount.</p>
          <SectionCard noPadding>
            <DataTable data={archivedDiscounts} columns={archivedColumns} keyExtractor={(d) => d.id} />
          </SectionCard>
        </div>
      )}

      <Sheet open={showForm} onOpenChange={setShowForm}>
        <SheetContent className="overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{editing ? `Edit ${editing.code}` : "New discount code"}</SheetTitle>
          </SheetHeader>
          <form onSubmit={handleSave} className="flex flex-col gap-4 px-6 pb-6">
            {!editing && (
              <>
                <FormField id="code" label="Code" required hint="Shoppers type this at checkout. Letters and numbers, no spaces.">
                  {(aria) => <Input {...aria} value={form.code} onChange={field("code")} required maxLength={40} autoCapitalize="characters" className="h-11 font-mono uppercase md:h-9" />}
                </FormField>
                <FormField id="type" label="Type" hint={form.type === "percentage" ? "Takes a share off the order." : "Takes a fixed number of rupees off the order."}>
                  {(aria) => (
                    <Select value={form.type} onValueChange={(v) => { if (v) setForm((f) => ({ ...f, type: v })); }}>
                      <SelectTrigger {...aria} className="h-11 w-full md:h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="percentage">Percentage off</SelectItem>
                        <SelectItem value="fixed_amount">Rupees off</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                </FormField>
              </>
            )}
            <FormField id="value" label={form.type === "percentage" ? "Percent off" : "Rupees off"} required hint={form.type === "percentage" ? "A whole number from 1 to 100." : "Whole rupees, for example 500."}>
              {(aria) => <Input {...aria} type="number" inputMode="numeric" min={1} max={form.type === "percentage" ? 100 : undefined} step={1} value={form.value} onChange={field("value")} required className="h-11 tabular-nums md:h-9" />}
            </FormField>
            <FormField id="minOrderAmount" label="Minimum order (Rs.)" optional hint="The code works only when the order reaches this amount.">
              {(aria) => <Input {...aria} type="number" inputMode="numeric" min={0} step={1} value={form.minOrderAmount} onChange={field("minOrderAmount")} className="h-11 tabular-nums md:h-9" />}
            </FormField>
            <FormField id="maxUses" label="Maximum total uses" optional hint="Leave empty for no limit.">
              {(aria) => <Input {...aria} type="number" inputMode="numeric" min={0} step={1} value={form.maxUses} onChange={field("maxUses")} className="h-11 tabular-nums md:h-9" />}
            </FormField>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField id="startDate" label="Starts" optional>
                {(aria) => <Input {...aria} type="date" value={form.startDate} onChange={field("startDate")} className="h-11 md:h-9" />}
              </FormField>
              <FormField id="endDate" label="Ends" optional>
                {(aria) => <Input {...aria} type="date" value={form.endDate} onChange={field("endDate")} className="h-11 md:h-9" />}
              </FormField>
            </div>
            {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
            <SheetFooter className="px-0">
              <Button type="submit" className="h-11 w-full md:h-9 md:w-auto" disabled={saving}>
                {saving ? "Saving…" : editing ? "Save changes" : "Create discount code"}
              </Button>
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
