import { notFound } from "next/navigation";

/**
 * BUG-S16-104: an address of a store that matches no page. Without this route Next answered with its own bare, black 404 instead of the store's not-found page
 * (../not-found.tsx, inside the store's header and footer). Every real page and file is more specific and wins.
 */
export default function MissingStorePage(): never {
  notFound();
}
