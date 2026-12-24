"use client";

import { createContext, useContext, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { NoPermission } from "@/components/shared/no-permission";
import { capabilityFor, startSendsOn } from "./nav-config";

/**
 * Sprint 15 phase 9: the signed-in level's capabilities, read once on the server by the dashboard layout and handed to the client. null means "not known":
 * then nothing is hidden and the server's answer decides. The server checks every request; this only shapes what the console shows.
 */
const CapabilitiesContext = createContext<readonly string[] | null>(null);

export function CapabilitiesProvider({ capabilities, children }: { capabilities: readonly string[] | null; children: ReactNode }) {
  return <CapabilitiesContext.Provider value={capabilities}>{children}</CapabilitiesContext.Provider>;
}

export function useCapabilities(): readonly string[] | null {
  return useContext(CapabilitiesContext);
}

/** True when the level has the capability, or when the capabilities are not known. */
export function useCan(capability: string): boolean {
  const capabilities = useCapabilities();
  return capabilities === null || capabilities.includes(capability);
}

/** Shows the page, or a clear "no permission" page when the level lacks the capability the page needs (instead of a page of failed reads). */
export function CapabilityGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const capabilities = useCapabilities();
  const needed = capabilityFor(pathname);
  if (startSendsOn(pathname, capabilities)) return <>{children}</>;
  if (needed !== null && capabilities !== null && !capabilities.includes(needed)) return <NoPermission />;
  return <>{children}</>;
}
