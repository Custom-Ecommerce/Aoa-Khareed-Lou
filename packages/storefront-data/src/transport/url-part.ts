/** One typed value inside an address. encodeURIComponent throws on a broken half of an emoji (a lone surrogate); here it becomes the replacement sign. */
export function urlPart(value: string): string {
  return encodeURIComponent(value.replace(/\p{Surrogate}/gu, "\uFFFD"));
}
