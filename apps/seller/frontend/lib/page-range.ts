/** True when the address asks for a page after the last one (an old link, or rows that are gone since). With no rows at all the usual empty text is right. */
export function isPastLastPage(page: number, totalPages: number): boolean {
  return totalPages > 0 && page > totalPages;
}
