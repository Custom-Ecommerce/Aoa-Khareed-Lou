"use client";

import type { ListEnvelope as PayloadFindResponse } from "@markaz/api-compat";
import type { Category as CategoryDoc } from "@markaz/contracts";
import { useState } from "react";
import { ArrowDown, ArrowUp, FolderTree, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { useStoreQuery } from "@/lib/hooks/use-dashboard-fetch";
import { useStoreFetch } from "@/lib/hooks/use-store-fetch";
import { groupPatch } from "@/lib/store-settings-form";
import {
  CATEGORY_DESCRIPTION_MAX,
  CATEGORY_NAME_MAX,
  CATEGORY_SLUG_MAX,
  categorySlugError,
  planCategoryMove,
} from "@/lib/categories";
import { PictureField } from "@/components/dashboard/online-store/PictureField";
import { DataTable } from "@/components/dashboard/shared/DataTable";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { ErrorState } from "@/components/dashboard/shared/ErrorState";
import { TableSkeleton } from "@/components/dashboard/shared/TableSkeleton";
import { FormField } from "@/components/dashboard/shared/FormField";
import { ROW_MENU_ITEM, RowMenu } from "@/components/dashboard/shared/RowMenu";
import { Thumb } from "@/components/dashboard/shared/Thumb";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { PageHeader } from "@/components/dashboard/shared/PageHeader";
import { RefreshButton } from "@/components/dashboard/shared/RefreshButton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";

/** The backend caps a page at 200. Reordering works on this one page. */
const LIST_URL = "/api/proxy/categories?limit=200";

type FormState = { name: string; slug: string; description: string; banner: { id: string; url: string | null } | null };

const EMPTY_FORM: FormState = { name: "", slug: "", description: "", banner: null };

/** S11-B9b: the picture a category has, as the list answers it (the media id, and its address as bannerUrl). */
function bannerOf(category: CategoryDoc): FormState["banner"] {
  const id = typeof category.banner === "string" ? category.banner : (category.banner?.id ?? null);
  if (!id) return null;
  const url = (category as CategoryDoc & { bannerUrl?: string | null }).bannerUrl;
  return { id, url: url ?? (typeof category.banner === "object" ? (category.banner?.url ?? null) : null) };
}

/** The server's message, as the proxy normalises every failure to `{ error, code }`. */
async function errorMessage(res: Response, fallback: string): Promise<string> {
  const data: unknown = await res.json().catch(() => null);
  if (typeof data === "object" && data !== null && "error" in data && typeof data.error === "string") return data.error;
  return fallback;
}

export default function DashboardCategoriesPage() {
  const storeFetch = useStoreFetch();
  const { data, loading, error: fetchError, refetch } = useStoreQuery<PayloadFindResponse<CategoryDoc>>("categories", LIST_URL);
  const categories = data?.docs ?? [];

  const [editing, setEditing] = useState<CategoryDoc | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [deleting, setDeleting] = useState<CategoryDoc | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const [moving, setMoving] = useState(false);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setShowForm(true);
  }

  function openEdit(category: CategoryDoc) {
    setEditing(category);
    setForm({ name: category.name, slug: category.slug, description: category.description ?? "", banner: bannerOf(category) });
    setFormError(null);
    setShowForm(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const slugProblem = categorySlugError(form.slug);
    if (slugProblem) {
      setFormError(slugProblem);
      return;
    }
    if (editing && form.slug.trim() === "") {
      setFormError("Enter a slug.");
      return;
    }

    setSaving(true);
    setFormError(null);
    const slug = form.slug.trim();
    const fields = {
      name: form.name.trim(),
      ...(slug ? { slug } : {}),
      description: form.description.trim() || null,
      // Sent only when it changed, so editing a name never touches the picture.
      ...((editing ? (bannerOf(editing)?.id ?? null) : null) !== (form.banner?.id ?? null) ? { banner: form.banner?.id ?? null } : {}),
    };
    // Only what changed is sent: a save never undoes what another tab saved in between (BUG-S16-088).
    const payload = editing ? groupPatch<Record<string, unknown>>({ name: editing.name, slug: editing.slug, description: editing.description?.trim() || null }, fields) : fields;
    if (payload === null) {
      setSaving(false);
      setShowForm(false);
      return;
    }
    try {
      const res = await storeFetch(editing ? `/api/proxy/categories/${editing.id}` : "/api/proxy/categories", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        setFormError(await errorMessage(res, "Could not save this category."));
        return;
      }
      setShowForm(false);
      toast.success(editing ? "Category updated." : "Category created.");
      refetch();
    } catch {
      setFormError("Could not reach the server. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function handleMove(index: number, direction: -1 | 1) {
    const changes = planCategoryMove(categories, index, direction);
    if (changes.length === 0) return;

    setMoving(true);
    try {
      const results = await Promise.all(
        changes.map((change) =>
          storeFetch(`/api/proxy/categories/${change.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ order: change.order }),
          }),
        ),
      );
      if (results.some((res) => !res.ok)) toast.error("Some categories could not be moved. Showing the saved order.");
    } catch {
      toast.error("Could not reach the server. Showing the saved order.");
    } finally {
      setMoving(false);
      refetch();
    }
  }

  async function handleDelete() {
    if (!deleting) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      const res = await storeFetch(`/api/proxy/categories/${deleting.id}`, { method: "DELETE" });
      if (!res.ok) {
        setDeleteError(await errorMessage(res, "Could not delete this category."));
        return;
      }
      setDeleting(null);
      toast.success("Category deleted.");
      refetch();
    } catch {
      setDeleteError("Could not reach the server. Please try again.");
    } finally {
      setDeleteBusy(false);
    }
  }

  /** The move buttons of a row: 44 px on a phone. The row's own name is in the label, so a screen reader hears which one moves. */
  function moveButtons(c: CategoryDoc) {
    const index = categories.findIndex((row) => row.id === c.id);
    return (
      <div className="flex items-center gap-1">
        <Button variant="outline" size="icon" className="size-11 md:size-9" aria-label={`Move ${c.name} up`} disabled={moving || index === 0} onClick={() => handleMove(index, -1)}>
          <ArrowUp aria-hidden="true" />
        </Button>
        <Button variant="outline" size="icon" className="size-11 md:size-9" aria-label={`Move ${c.name} down`} disabled={moving || index === categories.length - 1} onClick={() => handleMove(index, 1)}>
          <ArrowDown aria-hidden="true" />
        </Button>
      </div>
    );
  }

  function actions(c: CategoryDoc) {
    return (
      <div className="flex items-center justify-end gap-1">
        <Button variant="outline" className="h-11 md:h-9" onClick={() => openEdit(c)} aria-label={`Edit ${c.name}`}>
          <Pencil aria-hidden="true" /> Edit
        </Button>
        <RowMenu label={`More actions for ${c.name}`}>
          <DropdownMenuItem
            variant="destructive"
            className={ROW_MENU_ITEM}
            onClick={() => {
              setDeleteError(null);
              setDeleting(c);
            }}
          >
            <Trash2 aria-hidden="true" /> Delete
          </DropdownMenuItem>
        </RowMenu>
      </div>
    );
  }

  const nameBlock = (c: CategoryDoc) => (
    <span className="flex min-w-0 items-center gap-3">
      <Thumb src={bannerOf(c)?.url} className="size-12" />
      <span className="flex min-w-0 flex-col">
        <span className="flex items-center gap-2 font-medium">
          <span dir="auto" className="truncate">{c.name}</span>
          {c.isDemo ? <Badge variant="secondary">Demo</Badge> : null}
        </span>
        <span className="truncate font-mono text-xs text-muted-foreground">/{c.slug}</span>
      </span>
    </span>
  );

  const columns = [
    { header: "Order", className: "w-28", render: (c: CategoryDoc) => moveButtons(c) },
    { header: "Category", render: nameBlock },
    {
      header: "Description",
      render: (c: CategoryDoc) => <span dir="auto" className="line-clamp-2 max-w-sm whitespace-normal text-muted-foreground">{c.description || "No description"}</span>,
    },
    { header: <span className="sr-only">Actions</span>, className: "text-right", render: actions },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader title="Categories" description="Group your products so shoppers can find them. Shoppers only see categories that hold a published product.">
        <RefreshButton />
        <Button className="h-11 md:h-9" onClick={openCreate}>
          <Plus aria-hidden="true" /> New category
        </Button>
      </PageHeader>

      {loading ? (
        <TableSkeleton label="Loading categories" withToolbar={false} rows={5} />
      ) : fetchError ? (
        <ErrorState message={fetchError} onRetry={refetch} />
      ) : categories.length === 0 ? (
        <EmptyState
          headingLevel={2}
          title="No categories yet"
          description="Every product needs a category, so create one first. For example: Shirts, Shoes or Accessories."
          icon={<FolderTree className="size-7" strokeWidth={1.5} />}
          action={<Button className="h-11 md:h-9" onClick={openCreate}><Plus aria-hidden="true" /> Create a category</Button>}
        />
      ) : (
        <>
          <ul className="flex flex-col gap-3 lg:hidden" aria-label="Categories">
            {categories.map((c) => (
              <li key={c.id} className="flex flex-col gap-3 rounded-2xl border bg-card p-3">
                {nameBlock(c)}
                {c.description ? <p dir="auto" className="line-clamp-2 text-sm text-muted-foreground">{c.description}</p> : null}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {moveButtons(c)}
                  {actions(c)}
                </div>
              </li>
            ))}
          </ul>
          <div className="hidden lg:block">
            <DataTable data={categories} columns={columns} keyExtractor={(c) => c.id} stickyHeader caption="Categories" />
          </div>
        </>
      )}

      <Sheet open={showForm} onOpenChange={setShowForm}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{editing ? "Edit category" : "New category"}</SheetTitle>
          </SheetHeader>
          <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-5 overflow-y-auto px-6 pb-6" noValidate>
            <FormField id="category-name" label="Name" required>
              {(aria) => (
                <Input {...aria} dir="auto" value={form.name} maxLength={CATEGORY_NAME_MAX} className="h-11 md:h-9" onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
              )}
            </FormField>
            <FormField id="category-slug" label="Web address" optional hint={editing ? "Changing it changes the category's link." : "Made from the name if left empty."}>
              {(aria) => (
                <Input {...aria} value={form.slug} maxLength={CATEGORY_SLUG_MAX} onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))} className="h-11 font-mono md:h-9" autoCapitalize="none" spellCheck={false} />
              )}
            </FormField>
            <FormField id="category-description" label="Description" optional>
              {(aria) => (
                <Textarea {...aria} dir="auto" value={form.description} maxLength={CATEGORY_DESCRIPTION_MAX} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} rows={4} />
              )}
            </FormField>
            <PictureField
              label="Category picture"
              shape="tall"
              alt={(form.name.trim() || "Category") + " category"}
              value={form.banner}
              onChange={(banner) => setForm((f) => ({ ...f, banner }))}
              empty="When empty: the picture of one of its products is shown."
            />
            {formError && <p role="alert" className="text-sm font-medium text-destructive">{formError}</p>}
            <SheetFooter className="mt-auto px-0">
              <Button type="submit" className="h-11 md:h-9" disabled={saving || !form.name.trim()}>
                {saving ? "Saving…" : editing ? "Save changes" : "Create category"}
              </Button>
              {!form.name.trim() ? <p className="text-xs text-muted-foreground">Add a name to save.</p> : null}
            </SheetFooter>
          </form>
        </SheetContent>
      </Sheet>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => { if (!open) setDeleting(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete the category “{deleting?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes{" "}
              <span className="font-medium text-foreground">{deleting?.name}</span>. A category that still holds products
              cannot be deleted: move those products to another category first.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError && <p role="alert" className="px-1 text-xs font-medium text-destructive">{deleteError}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteBusy}>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={handleDelete} disabled={deleteBusy}>
              {deleteBusy ? "Deleting…" : "Delete category"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
