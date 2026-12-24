"use client";

import type { Category as CategoryDoc, ProductChannels, SellerProductDetail } from "@markaz/contracts";
import { useStoreFetch } from "@/lib/hooks/use-store-fetch";
import { useStoreQuery } from "@/lib/hooks/use-dashboard-fetch";
import { useStoreHref } from "@/lib/dashboard-context";
import { discountPercent } from "@/lib/product-pricing";
import { duplicateProduct, refusalMessage, runProductAction } from "@/lib/product-actions";
import { OUT_OF_STOCK_HINT, buildMatrix, rowProblem, usableOptions, variantPayload, willShowOutOfStock } from "@/lib/variant-matrix";
import type { MatrixRow, OptionDraft, RowValues } from "@/lib/variant-matrix";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { announcePlanLimit } from "@/lib/plan-usage";
import { ArrowLeft, ArrowRight, Copy, Eye, EyeOff, Globe, ImagePlus, RefreshCcw, Star, Store, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { FormField } from "@/components/dashboard/shared/FormField";
import { SaveBar } from "@/components/dashboard/shared/SaveBar";
import { SectionCard } from "@/components/dashboard/shared/SectionCard";
import { StatusBadge } from "@/components/dashboard/shared/StatusBadge";
import { Skeleton } from "@/components/ui/skeleton";
import { VariantBuilder } from "@/components/dashboard/VariantBuilder";
import { ProductSeo } from "@/components/dashboard/ProductSeo";
import { ProductVideos } from "@/components/dashboard/ProductVideos";
import type { VideoEntry } from "@/components/dashboard/ProductVideos";
import { uploadProblem } from "@/lib/media";
import { slugDraft, slugify } from "@/lib/slug";
import { thumbUrl } from "@/lib/thumb-url";

const MAX_IMAGES = 10;

/** Sprint 10 (D-121): where the product is sold. One stock count serves every channel. */
const LIVE_ON_OPTIONS: ReadonlyArray<{ value: ProductChannels; label: string; hint: string }> = [
  { value: "online", label: "Online store", hint: "Shoppers can buy it on your website." },
  { value: "pos", label: "Counter (POS) only", hint: "Sold at the counter. It never shows on your website." },
  { value: "both", label: "Online store and counter", hint: "Sold on your website and at the counter." },
];
const isProductChannels = (value: string | null): value is ProductChannels => LIVE_ON_OPTIONS.some((option) => option.value === value);
const MAX_HIGHLIGHTS = 10;

interface ImageEntry {
  id: string;
  url: string;
}

interface FormState {
  title: string;
  slug: string;
  description: string;
  highlights: string;
  categoryIds: string[];
  price: string;
  compareAtPrice: string;
  sku: string;
  barcode: string;
  trackQuantity: boolean;
  stockQuantity: string;
  deliveryCharge: string;
  isFeatured: boolean;
  hideWhenOutOfStock: boolean;
  channels: ProductChannels;
  images: ImageEntry[];
  videos: VideoEntry[];
  seoTitle: string;
  seoDescription: string;
  seoImage: string | null;
}

function initialState(product?: SellerProductDetail): FormState {
  const variant = product?.variants[0];
  return {
    title: product?.title ?? "",
    slug: product?.slug ?? "",
    description: product?.description ?? "",
    highlights: (product?.highlights ?? []).join("\n"),
    categoryIds: (product?.categories ?? []).map((category) => category.id),
    price: variant ? String(variant.price) : "",
    compareAtPrice: variant?.compareAtPrice != null ? String(variant.compareAtPrice) : "",
    sku: variant?.sku ?? "",
    barcode: variant?.barcode ?? "",
    trackQuantity: variant?.trackQuantity ?? true,
    stockQuantity: variant ? String(variant.stockQuantity) : "0",
    deliveryCharge: product?.deliveryCharge != null ? String(product.deliveryCharge) : "",
    isFeatured: product?.isFeatured ?? false,
    hideWhenOutOfStock: product?.hideWhenOutOfStock ?? false,
    channels: product?.channels ?? "online",
    images: (product?.media ?? []).map((media) => ({ id: media.id, url: media.url })),
    videos: product?.videos ?? [],
    seoTitle: product?.seoTitle ?? "",
    seoDescription: product?.seoDescription ?? "",
    seoImage: product?.seoImage ?? null,
  };
}

const optionalNumber = (value: string): number | null => (value.trim() === "" ? null : Number(value));
const optionalText = (value: string): string | null => (value.trim() === "" ? null : value.trim());

/** The Default variant's fields as the form holds them, in the shape the API takes. */
function defaultVariantFields(form: FormState) {
  return {
    price: Number(form.price),
    compareAtPrice: optionalNumber(form.compareAtPrice),
    sku: optionalText(form.sku),
    barcode: optionalText(form.barcode),
    trackQuantity: form.trackQuantity,
  };
}

/**
 * The update for the Default variant, or null when the seller changed none of it. Stock is never part of it (D-034). An
 * image taken out of the gallery is also taken off the variant, because the server refuses a link to anything else.
 */
function changedVariant(product: SellerProductDetail, form: FormState) {
  const variant = product.variants[0];
  const fields = defaultVariantFields(form);
  const lostImage = variant.imageId !== null && !form.images.some((image) => image.id === variant.imageId);
  const unchanged =
    !lostImage &&
    fields.price === variant.price &&
    fields.compareAtPrice === variant.compareAtPrice &&
    fields.sku === variant.sku &&
    fields.barcode === variant.barcode &&
    fields.trackQuantity === variant.trackQuantity;
  return unchanged ? null : { id: variant.id, ...fields, ...(lostImage ? { imageId: null } : {}) };
}

function savedDrafts(product?: SellerProductDetail): OptionDraft[] {
  return (product?.options ?? []).map((option, index) => ({ key: `saved-${index}`, name: option.name, values: [...option.values], source: index }));
}

export function ProductForm({ product }: { product?: SellerProductDetail }) {
  const storeFetch = useStoreFetch();
  const href = useStoreHref();
  const router = useRouter();
  const isEdit = Boolean(product);

  const [form, setForm] = useState<FormState>(() => initialState(product));
  const [drafts, setDrafts] = useState<OptionDraft[]>(() => savedDrafts(product));
  const [rowEdits, setRowEdits] = useState<Record<string, Partial<RowValues>>>({});
  const [confirmedRemoval, setConfirmedRemoval] = useState("");
  const [slugEdited, setSlugEdited] = useState(isEdit);
  const [touched, setTouched] = useState<ReadonlySet<string>>(new Set());
  const [savedOnce, setSavedOnce] = useState(false);
  const snapshot = useRef<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [saving, setSaving] = useState(false);
  const [published, setPublished] = useState(product?.status === "published");
  const [publishing, setPublishing] = useState(false);
  const [duplicating, setDuplicating] = useState(false);

  // Sprint 15 phase 8: the categories have a loading state (skeleton chips) and a failed state with a retry, so the field is never silently empty.
  // S12-B3: read through the cache layer, so the next product opened shows them at once.
  const categoryList = useStoreQuery<{ docs?: CategoryDoc[] }>("categories", "/api/proxy/categories?limit=200", { quiet: true });
  const categoriesLoaded = Array.isArray(categoryList.data?.docs);
  const categories = categoryList.data?.docs ?? [];
  // A failed request has no docs, and must not tell the seller that the store has no categories.
  const categoriesFailed = !categoriesLoaded && !categoryList.loading;

  const touch = useCallback((name: string) => setTouched((current) => (current.has(name) ? current : new Set(current).add(name))), []);

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    const remaining = MAX_IMAGES - form.images.length;
    if (remaining <= 0) {
      toast.error(`Maximum ${MAX_IMAGES} images per product.`);
      return;
    }
    setUploading(true);
    try {
      for (const file of files.slice(0, remaining)) {
        const problem = file.type.startsWith("video/") ? "Use a JPG, PNG, WebP or GIF image." : uploadProblem(file);
        if (problem) {
          toast.error(`${file.name}: ${problem}`);
          continue;
        }
        const body = new FormData();
        body.set("file", file);
        body.set("alt", form.title || "Product image");
        const res = await storeFetch("/api/proxy/media", { method: "POST", body });
        const data = await res.json();
        if (!res.ok) {
          toast.error(data?.error ?? "Image upload failed.");
          continue;
        }
        const doc = data.doc ?? data;
        setForm((f) => ({ ...f, images: [...f.images, { id: doc.id, url: doc.url ?? "" }] }));
      }
    } catch {
      toast.error("Could not reach the server. Please try again.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  function removeImage(id: string) {
    setForm((f) => ({ ...f, images: f.images.filter((img) => img.id !== id) }));
  }

  /** The gallery order is the shoppers' order: the first image is the primary one. */
  function moveImage(index: number, target: number) {
    setForm((f) => {
      const images = [...f.images];
      const [image] = images.splice(index, 1);
      images.splice(target, 0, image);
      return { ...f, images };
    });
  }

  /** Publishing acts on what is saved, so the page says so rather than guessing at unsaved edits. */
  async function togglePublished() {
    if (!product) return;
    setPublishing(true);
    const refusal = await runProductAction(storeFetch, product.id, published ? "unpublish" : "publish");
    setPublishing(false);
    if (refusal !== null) {
      toast.error(refusal);
      return;
    }
    setPublished(!published);
    toast.success(published ? "Unpublished." : "Published.");
    router.refresh();
  }

  async function duplicate() {
    if (!product) return;
    setDuplicating(true);
    const result = await duplicateProduct(storeFetch, product.id);
    setDuplicating(false);
    if ("refusal" in result) toast.error(result.refusal);
    else router.push(href(`/products/${result.id}`));
  }

  function toggleCategory(id: string, checked: boolean) {
    setForm((f) => ({
      ...f,
      categoryIds: checked ? [...f.categoryIds, id] : f.categoryIds.filter((categoryId) => categoryId !== id),
    }));
  }

  const matrix = useMemo(() => buildMatrix(drafts, product?.variants ?? []), [drafts, product]);
  /** With options the variants table takes over from the single price and stock fields. */
  const hasOptions = usableOptions(drafts).length > 0;
  const removalKey = matrix.removed.map((variant) => variant.id).join(",");
  const removalConfirmed = removalKey === "" || removalKey === confirmedRemoval;

  /** A row's values: what the seller typed, over what is saved. A new row starts from the product's own price. */
  function rowValues(row: MatrixRow): RowValues {
    const variant = product?.variants.find((candidate) => candidate.id === row.id);
    // The Default variant is being given options: what the seller typed in the single fields carries over.
    const fromForm = !variant || (product?.options.length ?? 0) === 0;
    const base: RowValues = {
      price: fromForm ? form.price : String(variant.price),
      compareAt: !variant ? "" : fromForm ? form.compareAtPrice : variant.compareAtPrice === null ? "" : String(variant.compareAtPrice),
      sku: !variant ? "" : fromForm ? form.sku : (variant.sku ?? ""),
      barcode: !variant ? "" : fromForm ? form.barcode : (variant.barcode ?? ""),
      imageId: variant?.imageId ?? null,
      trackQuantity: fromForm ? form.trackQuantity : variant.trackQuantity,
      lowStock: variant?.lowStockThreshold != null ? String(variant.lowStockThreshold) : "",
      stock: "0",
    };
    return { ...base, ...rowEdits[row.key] };
  }

  function changeRows(keys: readonly string[], change: Partial<RowValues>) {
    setRowEdits((edits) => ({ ...edits, ...Object.fromEntries(keys.map((key) => [key, { ...edits[key], ...change }])) }));
  }

  const highlights = form.highlights.split("\n").map((line) => line.trim()).filter(Boolean);
  const price = Number(form.price);
  const compareAt = optionalNumber(form.compareAtPrice);
  const percentOff = discountPercent(Math.round(price), compareAt === null ? null : Math.round(compareAt));

  const priceError = !hasOptions && form.price !== "" && price < 0 ? "Price cannot be negative." : null;
  const compareAtError =
    !hasOptions && compareAt !== null && form.price !== "" && compareAt <= price
      ? "The compare-at price must be higher than the price."
      : null;
  const highlightsError = highlights.length > MAX_HIGHLIGHTS ? `At most ${MAX_HIGHLIGHTS} highlights.` : null;
  const variantProblem = (() => {
    if (drafts.some((draft) => draft.name.trim() === "" || draft.values.length === 0)) return "Give every option a name and at least one value.";
    const names = drafts.map((draft) => draft.name.trim().toLowerCase());
    if (new Set(names).size !== names.length) return "Two options have the same name.";
    if (matrix.tooMany) return "This product has too many variants.";
    if (!removalConfirmed) return "Confirm the variants that will be removed.";
    if (hasOptions && matrix.rows.some((row) => rowProblem(rowValues(row), row.id === null) !== null)) return "Fix the variants marked in the table.";
    return null;
  })();
  const isInvalid =
    !form.title.trim() ||
    form.categoryIds.length === 0 ||
    (!hasOptions && form.price === "") ||
    !!priceError ||
    !!compareAtError ||
    !!highlightsError ||
    variantProblem !== null;

  // Unsaved changes: what the form holds now against what it held when it opened. Editing a value back puts it back to "no changes".
  const current = JSON.stringify([form, drafts, rowEdits, confirmedRemoval]);
  if (snapshot.current === null) snapshot.current = current;
  const dirty = current !== snapshot.current;
  const uploadBusy = uploading || uploadingVideo;
  const disabledReason = uploadBusy
    ? "Wait for the upload to finish."
    : !form.title.trim()
      ? "Add a title to save."
      : form.categoryIds.length === 0
        ? "Choose at least one category to save."
        : !hasOptions && form.price === ""
          ? "Enter a price to save."
          : (priceError ?? compareAtError ?? highlightsError ?? variantProblem);

  function discard() {
    setForm(initialState(product));
    setDrafts(savedDrafts(product));
    setRowEdits({});
    setConfirmedRemoval("");
    setSlugEdited(isEdit);
    setTouched(new Set());
  }

  // A tab closed or reloaded with unsaved changes asks first.
  useEffect(() => {
    if (!dirty || saving || savedOnce) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, saving, savedOnce]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isInvalid) {
      toast.error(variantProblem ?? "Title, price, and at least one category are required.");
      return;
    }

    const shared = {
      title: form.title.trim(),
      description: form.description.trim() === "" ? null : form.description.trim(),
      highlights,
      categories: form.categoryIds,
      media: form.images.map((img) => img.id),
      videos: form.videos.map((video) => video.id),
      seoTitle: optionalText(form.seoTitle),
      seoDescription: optionalText(form.seoDescription),
      seoImage: form.seoImage,
      deliveryCharge: optionalNumber(form.deliveryCharge),
      isFeatured: form.isFeatured,
      hideWhenOutOfStock: form.hideWhenOutOfStock,
      channels: form.channels,
    };

    const gallery = new Set(form.images.map((img) => img.id));
    // Options and the whole list go together (D-036): a saved variant left out of the list is removed.
    const variantData = {
      options: usableOptions(drafts).map((option) => ({ name: option.name.trim(), values: option.values })),
      variants: matrix.rows.map((row) => variantPayload(row, rowValues(row), gallery)),
    };

    let data: Record<string, unknown>;
    if (product && hasOptions) {
      data = { ...shared, slug: slugify(form.slug), ...variantData };
    } else if (product && product.options.length > 0) {
      // The last option was taken away: one variant stays, as the Default variant.
      const kept = changedVariant(product, form) ?? { id: product.variants[0].id };
      data = { ...shared, slug: slugify(form.slug), options: [], variants: [{ ...kept, optionValues: [] }] };
    } else if (product) {
      const variant = changedVariant(product, form);
      data = { ...shared, slug: slugify(form.slug), ...(variant ? { variants: [variant] } : {}) };
    } else if (hasOptions) {
      data = { ...shared, ...(slugify(form.slug) ? { slug: slugify(form.slug) } : {}), ...variantData };
    } else {
      data = {
        ...shared,
        ...(slugify(form.slug) ? { slug: slugify(form.slug) } : {}),
        ...defaultVariantFields(form),
        stockQuantity: Number(form.stockQuantity) || 0,
      };
    }

    setSaving(true);
    try {
      const url = product ? `/api/dashboard/products/${product.id}` : "/api/dashboard/products";
      const res = await storeFetch(url, {
        method: product ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const resData = await res.json();
      if (!res.ok) {
        // Sprint 6 EP-14: a refused add (the plan's product limit) opens the upgrade dialog; the form keeps what was typed.
        if (announcePlanLimit(resData)) return;
        toast.error(refusalMessage(resData));
        return;
      }
      setSavedOnce(true);
      toast.success(isEdit ? "Product saved." : "Product created.");
      router.push(href("/products"));
      router.refresh();
    } catch {
      toast.error("Could not reach the backend. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const showTitleError = touched.has("title") && !form.title.trim();
  const showCategoryError = touched.has("categories") && categoriesLoaded && form.categoryIds.length === 0 && categories.length > 0;
  const showPriceMissing = touched.has("price") && !hasOptions && form.price === "";
  const moneyInput = "h-11 pl-10 tabular-nums md:h-9";

  return (
    <form onSubmit={handleSubmit} className="flex max-w-3xl flex-col gap-6" noValidate>
      {product?.takedown ? (
        <div role="alert" className="rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm">
          <p className="font-semibold">Removed by admin</p>
          <p className="mt-1">{product.takedown.reason}</p>
          <p className="mt-1 text-xs text-muted-foreground">Shoppers cannot see this product, and it cannot be published until an admin restores it.</p>
        </div>
      ) : null}

      <SectionCard title="Basics" description="What shoppers read first.">
        <div id="section-basics" className="flex flex-col gap-5">
          <FormField id="title" label="Title" required error={showTitleError ? "Add a title." : null}>
            {(aria) => (
              <Input
                {...aria}
                dir="auto"
                value={form.title}
                className="h-11 md:h-9"
                onBlur={() => touch("title")}
                onChange={(e) => {
                  const title = e.target.value;
                  setForm((f) => ({ ...f, title, slug: slugEdited ? f.slug : slugify(title) }));
                }}
                required
              />
            )}
          </FormField>

          <FormField
            id="slug"
            label="Web address"
            hint={isEdit ? "Changing the title does not change the web address." : "Made from the title. You can edit it."}
            error={published && product && form.slug !== product.slug ? "This product is published. Changing its web address changes its link, and the old link will stop working: there are no redirects yet." : null}
          >
            {(aria) => (
              <Input
                {...aria}
                value={form.slug}
                className="h-11 font-mono md:h-9"
                autoCapitalize="none"
                spellCheck={false}
                onChange={(e) => {
                  setSlugEdited(true);
                  setForm((f) => ({ ...f, slug: slugDraft(e.target.value) }));
                }}
                onBlur={() => setForm((f) => ({ ...f, slug: slugify(f.slug) }))}
              />
            )}
          </FormField>

          <FormField id="description" label="Description" optional hint="Plain text only. Line breaks are kept." >
            {(aria) => (
              <Textarea
                {...aria}
                dir="auto"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                maxLength={5000}
                rows={5}
              />
            )}
          </FormField>

          <FormField id="highlights" label="Highlights" optional hint={`One per line, up to ${MAX_HIGHLIGHTS}. Shown as short bullet points.`} error={highlightsError}>
            {(aria) => (
              <Textarea {...aria} dir="auto" value={form.highlights} onChange={(e) => setForm((f) => ({ ...f, highlights: e.target.value }))} rows={3} />
            )}
          </FormField>
        </div>
      </SectionCard>

      <SectionCard title="Pictures and videos" description={`The first picture is the main one. Up to ${MAX_IMAGES} pictures.`}>
        <div id="section-media" className="flex flex-col gap-5">
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4" aria-label="Product pictures">
            {form.images.map((img, index) => (
              <li key={img.id} className="flex flex-col gap-1.5">
                <div className="relative aspect-square overflow-hidden rounded-xl border border-border bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={thumbUrl(img.url, 200)} alt={`Product picture ${index + 1}`} className="size-full object-cover" loading="lazy" decoding="async" />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={`Remove picture ${index + 1}`}
                    className="absolute right-1.5 top-1.5 size-11 rounded-full bg-background/90 md:size-8"
                    onClick={() => removeImage(img.id)}
                  >
                    <X aria-hidden="true" />
                  </Button>
                  {index === 0 ? <span className="absolute bottom-1.5 left-1.5 rounded-md bg-background/95 px-1.5 py-0.5 text-xs font-medium">Main picture</span> : null}
                </div>
                <div className="flex items-center justify-between">
                  <Button type="button" variant="ghost" size="icon" aria-label={`Move picture ${index + 1} earlier`} className="size-11 md:size-8" disabled={index === 0} onClick={() => moveImage(index, index - 1)}>
                    <ArrowLeft aria-hidden="true" />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" aria-label={`Make picture ${index + 1} the main picture`} className="size-11 md:size-8" disabled={index === 0} onClick={() => moveImage(index, 0)}>
                    <Star aria-hidden="true" />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" aria-label={`Move picture ${index + 1} later`} className="size-11 md:size-8" disabled={index === form.images.length - 1} onClick={() => moveImage(index, index + 1)}>
                    <ArrowRight aria-hidden="true" />
                  </Button>
                </div>
              </li>
            ))}
            {form.images.length < MAX_IMAGES ? (
              <li>
                <label className="focus-within:ring-3 focus-within:ring-ring/50 flex aspect-square cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-input bg-card text-sm text-muted-foreground transition-colors hover:bg-muted/50">
                  <ImagePlus className="size-6" aria-hidden="true" />
                  <span className="font-medium">{uploading ? "Uploading…" : "Add pictures"}</span>
                  <input type="file" multiple accept="image/*" className="sr-only" aria-label="Add product pictures" onChange={handleImageUpload} disabled={uploading} />
                </label>
              </li>
            ) : null}
          </ul>
          <ProductVideos
            videos={form.videos}
            alt={form.title}
            onChange={(update) => setForm((f) => ({ ...f, videos: update(f.videos) }))}
            onBusyChange={setUploadingVideo}
          />
        </div>
      </SectionCard>

      <SectionCard title="Price" description={hasOptions ? "The price of each version is set in the variants table below." : "What shoppers pay, in whole rupees."}>
        <div id="section-pricing" className="flex flex-col gap-5">
          {hasOptions ? null : (
            <div className="grid gap-5 sm:grid-cols-2">
              <FormField id="price" label="Price" required error={priceError ?? (showPriceMissing ? "Enter a price." : null)}>
                {(aria) => (
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground" aria-hidden="true">Rs.</span>
                    <Input {...aria} type="number" inputMode="numeric" min={0} step={1} value={form.price} className={moneyInput} onBlur={() => touch("price")} onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))} required />
                  </div>
                )}
              </FormField>
              <FormField id="compareAtPrice" label="Compare-at price" optional error={compareAtError} hint={percentOff > 0 ? `Shoppers see ${percentOff}% off.` : "The old price, crossed out. Must be higher than the price."}>
                {(aria) => (
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground" aria-hidden="true">Rs.</span>
                    <Input {...aria} type="number" inputMode="numeric" min={0} step={1} value={form.compareAtPrice} className={moneyInput} onChange={(e) => setForm((f) => ({ ...f, compareAtPrice: e.target.value }))} />
                  </div>
                )}
              </FormField>
            </div>
          )}
          <FormField id="deliveryCharge" label="Delivery charge for this product" optional hint="Leave empty to use your store's delivery rate.">
            {(aria) => (
              <div className="relative sm:max-w-xs">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground" aria-hidden="true">Rs.</span>
                <Input {...aria} type="number" inputMode="numeric" min={0} step={1} value={form.deliveryCharge} className={moneyInput} onChange={(e) => setForm((f) => ({ ...f, deliveryCharge: e.target.value }))} />
              </div>
            )}
          </FormField>
        </div>
      </SectionCard>

      <SectionCard title="Variants" description="Sizes, colours or any other versions of this product.">
        <div id="section-variants">
          <VariantBuilder
            drafts={drafts}
            onDraftsChange={setDrafts}
            matrix={matrix}
            valuesOf={rowValues}
            onRowsChange={changeRows}
            images={form.images}
            stockOf={(id) => product?.variants.find((variant) => variant.id === id) ?? null}
            inventoryHref={href("/inventory")}
            removalConfirmed={removalConfirmed}
            onRemovalConfirmed={(confirmed) => setConfirmedRemoval(confirmed ? removalKey : "")}
          />
        </div>
      </SectionCard>

      {hasOptions ? null : (
        <SectionCard title="Stock" description="How many you have, and how to find them.">
          <div id="section-inventory" className="flex flex-col gap-5">
            <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
              <Checkbox id="trackQuantity" checked={form.trackQuantity} onCheckedChange={(checked) => setForm((f) => ({ ...f, trackQuantity: checked === true }))} />
              Count how many I have
            </label>
            <div className="grid gap-5 sm:grid-cols-2">
              <FormField
                id="stockQuantity"
                label={isEdit ? "In stock now" : "Starting stock"}
                hint={isEdit ? "To change it, use Adjust stock in Inventory, so every change is on record." : undefined}
              >
                {(aria) => (
                  <Input {...aria} type="number" inputMode="numeric" min={0} step={1} value={form.stockQuantity} className="h-11 tabular-nums md:h-9" onChange={(e) => setForm((f) => ({ ...f, stockQuantity: e.target.value }))} readOnly={isEdit} disabled={isEdit} />
                )}
              </FormField>
              {isEdit ? (
                <div className="flex items-end">
                  <Button variant="outline" className="h-11 md:h-9" render={<Link href={href("/inventory")} />}>Adjust stock in Inventory</Button>
                </div>
              ) : null}
              <FormField id="sku" label="SKU" optional hint="Your own code for this product.">
                {(aria) => <Input {...aria} value={form.sku} className="h-11 md:h-9" onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))} maxLength={64} />}
              </FormField>
              <FormField id="barcode" label="Barcode" optional hint="Scanned at the counter.">
                {(aria) => <Input {...aria} inputMode="numeric" value={form.barcode} className="h-11 md:h-9" onChange={(e) => setForm((f) => ({ ...f, barcode: e.target.value }))} maxLength={64} />}
              </FormField>
            </div>
            {!isEdit && willShowOutOfStock(form.trackQuantity, form.stockQuantity) ? (
              <p role="status" className="rounded-lg bg-warning/15 px-3 py-2 text-sm text-foreground">{OUT_OF_STOCK_HINT}</p>
            ) : null}
          </div>
        </SectionCard>
      )}

      <SectionCard title="Where it is sold" description="One stock count serves every place you sell.">
        <fieldset id="section-channel" className="flex flex-col gap-2">
          <legend className="sr-only">Where this product is sold</legend>
          {LIVE_ON_OPTIONS.map((option) => {
            const checked = form.channels === option.value;
            return (
              <label
                key={option.value}
                className={
                  "flex min-h-14 cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors focus-within:ring-3 focus-within:ring-ring/50 " +
                  (checked ? "border-primary-ink bg-primary/10" : "border-border hover:bg-muted/50")
                }
              >
                <input
                  type="radio"
                  name="channels"
                  value={option.value}
                  checked={checked}
                  onChange={() => {
                    if (isProductChannels(option.value)) setForm((f) => ({ ...f, channels: option.value }));
                  }}
                  className="peer sr-only"
                />
                <span
                  aria-hidden="true"
                  className={
                    "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border " +
                    (checked ? "border-primary-ink" : "border-input")
                  }
                >
                  {checked ? <span className="size-2.5 rounded-full bg-primary-ink" /> : null}
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="flex items-center gap-2 text-sm font-medium">
                    {option.value !== "pos" ? <Globe className="size-4" aria-hidden="true" /> : null}
                    {option.value !== "online" ? <Store className="size-4" aria-hidden="true" /> : null}
                    {option.label}
                  </span>
                  <span className="text-xs text-muted-foreground">{option.hint}</span>
                </span>
              </label>
            );
          })}
        </fieldset>
      </SectionCard>

      <SectionCard title="Search engine listing" description="How this product looks in Google. Leave empty to use the title and description.">
        <div id="section-seo">
          <ProductSeo
            values={{ seoTitle: form.seoTitle, seoDescription: form.seoDescription, seoImage: form.seoImage }}
            title={form.title}
            description={form.description}
            slug={form.slug}
            images={form.images}
            onChange={(change) => setForm((f) => ({ ...f, ...change }))}
          />
        </div>
      </SectionCard>

      <SectionCard title="Organise" description="Categories help shoppers find it. They also decide where it appears in your store.">
        <div id="section-organise" className="flex flex-col gap-5">
          <fieldset className="flex flex-col gap-2" aria-describedby="categories-hint">
            <legend className="mb-1 flex items-center gap-1.5 text-sm font-medium">Categories <span aria-hidden="true" className="text-destructive">*</span></legend>
            {categoriesFailed ? (
              <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm">
                <span>Could not load your categories.</span>
                <Button type="button" variant="outline" className="h-11 md:h-9" onClick={() => void categoryList.refetch()}>
                  <RefreshCcw aria-hidden="true" /> Try again
                </Button>
              </div>
            ) : !categoriesLoaded ? (
              <div role="status" aria-busy="true" className="flex flex-wrap gap-2">
                <span className="sr-only">Loading categories…</span>
                {[28, 36, 24, 32].map((width) => (
                  <Skeleton key={width} className="h-11 rounded-full md:h-9" style={{ width: `${width * 4}px` }} />
                ))}
              </div>
            ) : categories.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                You have no categories yet.{" "}
                <Link href={href("/categories")} className="font-medium text-primary-ink underline underline-offset-4">Create a category first</Link>
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {categories.map((category) => {
                  const checked = form.categoryIds.includes(category.id);
                  return (
                    <label
                      key={category.id}
                      className={
                        "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-sm transition-colors focus-within:ring-3 focus-within:ring-ring/50 md:min-h-9 " +
                        (checked ? "border-primary-ink bg-primary/10 font-medium" : "border-border hover:bg-muted/50")
                      }
                    >
                      <Checkbox
                        id={`category-${category.id}`}
                        checked={checked}
                        onCheckedChange={(next) => {
                          touch("categories");
                          toggleCategory(category.id, next === true);
                        }}
                      />
                      <span dir="auto">{category.name}</span>
                    </label>
                  );
                })}
              </div>
            )}
            <p id="categories-hint" className="text-xs text-muted-foreground">Choose at least one.</p>
            {showCategoryError ? <p role="alert" className="text-xs font-medium text-destructive">Choose at least one category.</p> : null}
          </fieldset>

          <div className="flex flex-col">
            <label className="flex min-h-11 items-center gap-3 text-sm">
              <Checkbox id="isFeatured" checked={form.isFeatured} onCheckedChange={(checked) => setForm((f) => ({ ...f, isFeatured: checked === true }))} />
              Show this product on the home page
            </label>
            <label className="flex min-h-11 items-center gap-3 text-sm">
              <Checkbox id="hideWhenOutOfStock" checked={form.hideWhenOutOfStock} onCheckedChange={(checked) => setForm((f) => ({ ...f, hideWhenOutOfStock: checked === true }))} />
              Hide it from the store while it is out of stock
            </label>
          </div>
        </div>
      </SectionCard>

      <SaveBar
        dirty={dirty}
        saving={saving}
        saveLabel={isEdit ? "Save changes" : "Create product"}
        savingLabel="Saving…"
        disabledReason={dirty || !isEdit ? disabledReason : null}
        onDiscard={discard}
        savedAt={savedOnce}
      >
        {product ? (
          <>
            <StatusBadge status={published ? "published" : "draft"} />
            <Button type="button" variant="outline" className="h-11 md:h-9" disabled={saving || publishing || (Boolean(product.takedown) && !published)} onClick={togglePublished} title="Publishing uses the last saved version.">
              {published ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              {publishing ? "Working…" : published ? "Unpublish" : "Publish"}
            </Button>
            {product.isDemo ? null : (
              <Button type="button" variant="outline" className="h-11 md:h-9" disabled={saving || duplicating || Boolean(product.takedown)} onClick={duplicate}>
                <Copy aria-hidden="true" /> {duplicating ? "Working…" : "Duplicate"}
              </Button>
            )}
          </>
        ) : null}
      </SaveBar>
    </form>
  );
}
