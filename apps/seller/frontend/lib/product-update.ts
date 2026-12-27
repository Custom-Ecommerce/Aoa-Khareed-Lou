import type { ProductChannels } from "@markaz/contracts";

import { slugify } from "@/lib/slug";
import { groupPatch } from "@/lib/store-settings-form";

/**
 * What the product form sends (BUG-S16-088). A new product sends every field. An edit sends only what the seller changed since the form opened, so a save never
 * undoes what a colleague or another tab saved in between; of two changes to the same field the last one stays. No React and no fetch, so it can be tested alone.
 */

export interface ProductFormFields {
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
  images: Array<{ id: string; url: string }>;
  videos: Array<{ id: string }>;
  seoTitle: string;
  seoDescription: string;
  seoImage: string | null;
}

export const EMPTY_PRODUCT_FORM: ProductFormFields = {
  title: "",
  slug: "",
  description: "",
  highlights: "",
  categoryIds: [],
  price: "",
  compareAtPrice: "",
  sku: "",
  barcode: "",
  trackQuantity: true,
  stockQuantity: "0",
  deliveryCharge: "",
  isFeatured: false,
  hideWhenOutOfStock: false,
  channels: "online",
  images: [],
  videos: [],
  seoTitle: "",
  seoDescription: "",
  seoImage: null,
};

export const optionalNumber = (value: string): number | null => (value.trim() === "" ? null : Number(value));
const optionalText = (value: string): string | null => (value.trim() === "" ? null : value.trim());

export const highlightLines = (text: string): string[] => text.split("\n").map((line) => line.trim()).filter(Boolean);

/** The product's own fields as the API takes them, without the address (slug) and the variants. */
export function productFields(form: ProductFormFields) {
  return {
    title: form.title.trim(),
    description: optionalText(form.description),
    highlights: highlightLines(form.highlights),
    categories: form.categoryIds,
    media: form.images.map((image) => image.id),
    videos: form.videos.map((video) => video.id),
    seoTitle: optionalText(form.seoTitle),
    seoDescription: optionalText(form.seoDescription),
    seoImage: form.seoImage,
    deliveryCharge: optionalNumber(form.deliveryCharge),
    isFeatured: form.isFeatured,
    hideWhenOutOfStock: form.hideWhenOutOfStock,
    channels: form.channels,
  };
}

/** The Default variant's fields as the form holds them, in the shape the API takes. */
export function defaultVariantFields(form: ProductFormFields) {
  return {
    price: Number(form.price),
    compareAtPrice: optionalNumber(form.compareAtPrice),
    sku: optionalText(form.sku),
    barcode: optionalText(form.barcode),
    trackQuantity: form.trackQuantity,
  };
}

/** The product's own fields that differ from what the form opened with. Empty when none does. */
export function productUpdate(opened: ProductFormFields, form: ProductFormFields): Record<string, unknown> {
  return groupPatch({ ...productFields(opened), slug: slugify(opened.slug) }, { ...productFields(form), slug: slugify(form.slug) }) ?? {};
}

/**
 * The update for the Default variant, or null when the seller changed none of it. Stock is never part of it (D-034). An
 * image taken out of the gallery is also taken off the variant, because the server refuses a link to anything else.
 */
export function changedVariant(variant: { id: string; imageId: string | null }, opened: ProductFormFields, form: ProductFormFields) {
  const lostImage = variant.imageId !== null && !form.images.some((image) => image.id === variant.imageId);
  const fields = groupPatch(defaultVariantFields(opened), defaultVariantFields(form));
  return fields === null && !lostImage ? null : { id: variant.id, ...fields, ...(lostImage ? { imageId: null } : {}) };
}
