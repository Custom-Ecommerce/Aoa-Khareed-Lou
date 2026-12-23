import "server-only";
import { headers } from "next/headers";
import { REQUEST_PATH_HEADER, loginClearHref } from "@/lib/return-path";

/** The login address for a request whose session the backend refused: it comes back to the page that was asked for. */
export async function loginClearHrefFromRequest(): Promise<string> {
  return loginClearHref((await headers()).get(REQUEST_PATH_HEADER));
}
