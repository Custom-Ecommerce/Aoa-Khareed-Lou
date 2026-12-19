/**
 * Sprint 15 phase 8 follow-up: the address to draw a small picture from. A picture on Cloudinary is asked for at the size it is drawn (twice the size for
 * sharp screens, a square crop, the best format and quality), so a list of products does not download eight full-size photos for eight 48 px squares. Any
 * other address (a picture from another host, a local file address) is returned as it is. The stored address is never changed: this is for display only.
 */
const CLOUDINARY_UPLOAD = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/;

export function thumbUrl(src: string, size: number): string {
  const match = CLOUDINARY_UPLOAD.exec(src);
  if (!match || !Number.isFinite(size) || size < 16) return src;
  const edge = Math.min(2048, Math.round(size * 2));
  return match[1] + "c_fill,f_auto,q_auto,w_" + edge + ",h_" + edge + "/" + match[2];
}
