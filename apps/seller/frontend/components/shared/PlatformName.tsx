"use client";

import * as React from "react";
import { PLATFORM_NAME_DEFAULT } from "@markaz/contracts/brand";

/**
 * Sprint 15 phase 7B: the platform's name (the admin console's Platform name setting), written by the root layout from the public appearance read and handed to
 * every client component that shows the brand. Without a provider (a test, an error page) it is the built-in default.
 */
const PlatformNameContext = React.createContext<string>(PLATFORM_NAME_DEFAULT);

export function PlatformNameProvider({ name, children }: { name: string; children: React.ReactNode }) {
  return <PlatformNameContext.Provider value={name}>{children}</PlatformNameContext.Provider>;
}

export function usePlatformName(): string {
  return React.useContext(PlatformNameContext);
}
