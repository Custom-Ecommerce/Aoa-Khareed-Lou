/** Lowercase Latin letters and digits with single dashes. An accented letter keeps its base letter ("é" is "e"), as in the backend's slugFromText. */
const collapse = (input: string): string =>
  input
    .trimStart()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "");

/** A finished web address, or "" for a text with no Latin letter or digit (an Urdu title). */
export function slugify(input: string): string {
  return collapse(input).replace(/-+$/, "");
}

/** A web address while it is being typed: a dash at the end stays, or "soft-shawl" could never be typed. The field finishes it with slugify when it is left. */
export function slugDraft(input: string, maxLength?: number): string {
  return collapse(input).slice(0, maxLength);
}
