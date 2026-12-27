/*
 * Milli's picture addresses. Pure. S11-B9d2: the theme ships no picture and no film of its own; its demo material lives in the Theme Lab.
 * A seller's picture is an absolute address: on Cloudinary it is asked for in the width it is drawn (BUG-S16-079), any other is used as it is. A picture served by the SAME site whose name ends "-800.webp" (the Theme Lab's own) also has a
 * 400 px copy beside it.
 */
import { pictureAt, pictureSrcSet } from "@markaz/storefront-data";

const TWO_WIDTHS = /^(\/[a-z0-9/-]+)-800\.webp$/;

/** The widths of a picture that has them; nothing for any other address. */
export function srcSetOf(url: string): string | undefined {
  const match = TWO_WIDTHS.exec(url);
  return match ? match[1] + "-400.webp 400w, " + url + " 800w" : pictureSrcSet(url);
}

/** The smaller copy of a picture that has one, for tiny places (thumbnails, swatches). */
export function smallOf(url: string): string {
  const match = TWO_WIDTHS.exec(url);
  return match ? match[1] + "-400.webp" : pictureAt(url, 400);
}
