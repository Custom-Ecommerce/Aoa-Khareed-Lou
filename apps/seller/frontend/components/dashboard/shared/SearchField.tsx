"use client";

import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Sprint 15 phase 9: a labelled search box with its icon, 44 px tall. The page debounces and applies it. */
export function SearchField({ id, label = "Search", value, onChange, placeholder, maxLength = 80 }: { id: string; label?: string; value: string; onChange: (value: string) => void; placeholder?: string; maxLength?: number }) {
  return (
    <div className="grid min-w-0 gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input id={id} type="search" className="h-11 pl-9" value={value} maxLength={maxLength} placeholder={placeholder} inputMode="search" autoComplete="off" onChange={(event) => onChange(event.target.value)} />
      </div>
    </div>
  );
}
