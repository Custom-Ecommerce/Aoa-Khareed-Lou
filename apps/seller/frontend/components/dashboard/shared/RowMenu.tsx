"use client";

import type { ReactNode } from "react";
import { MoreHorizontal } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";

/**
 * Sprint 15 phase 8: the "more actions" menu of a table row or a card. One quiet icon button (44 px on a phone, 36 px with a pointer) that holds the
 * secondary and the destructive actions, so a row shows one primary action and nothing competes with it. `label` names the row for screen readers.
 */
export function RowMenu({ label, children }: { label: string; children: ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button type="button" variant="ghost" size="icon" aria-label={label} className="size-11 md:size-9" />}>
        <MoreHorizontal aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52 min-w-52">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The class for a menu item so it is a comfortable target on a phone. */
export const ROW_MENU_ITEM = "min-h-11 md:min-h-8";
