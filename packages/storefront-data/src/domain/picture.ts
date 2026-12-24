/*
 * BUG-S16-079: the size a seller's picture is loaded in. Sellers upload photos straight from a camera or phone (up to 10 MB). A picture on Cloudinary is asked for
 * in the width it is drawn, in the best format and quality; any other address (another host, a local file) is used as it is. For display only: the stored
 * address never changes. The seller portal does the same for its small pictures (apps/seller/frontend/lib/thumb-url.ts).
 */
const CLOUDINARY_UPLOAD = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/;
/** An address that already asks for a size or a format: it is left alone. */
const ALREADY_SIZED = /^[^/]*\b[a-z]{1,2}_[a-z0-9]+(,[^/]*)?\//;

/** Phone card, phone at full width, laptop, and wide or very sharp screens. */
export const PICTURE_WIDTHS = [400, 800, 1200, 1600, 2400] as const;

/** The picture at most `width` pixels wide. It is never made larger than the upload. */
export function pictureAt(url: string, width: number): string {
  const match = CLOUDINARY_UPLOAD.exec(url);
  if (!match || ALREADY_SIZED.test(match[2] ?? "")) return url;
  return match[1] + "c_limit,f_auto,q_auto,w_" + width + "/" + match[2];
}

/** The widths a browser may choose from, or nothing when the host cannot resize. */
export function pictureSrcSet(url: string): string | undefined {
  if (pictureAt(url, 800) === url) return undefined;
  return PICTURE_WIDTHS.map((width) => pictureAt(url, width) + " " + width + "w").join(", ");
}

/** For <img {...pictureSources(url, sizes)}>: `sizes` says how wide the picture is drawn. */
export function pictureSources(url: string, sizes: string): { src: string; srcSet?: string; sizes?: string } {
  const srcSet = pictureSrcSet(url);
  return srcSet === undefined ? { src: url } : { src: pictureAt(url, 1200), srcSet, sizes };
}

/** A hero is as wide as the screen. On a phone it is tall, so a wide picture is cut at the sides and must be wider than the screen to stay sharp. */
export const HERO_SIZES = "(max-width: 767px) 200vw, 100vw";
