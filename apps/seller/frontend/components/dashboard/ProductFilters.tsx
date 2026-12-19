"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { PRODUCT_SEARCH_MAX, PRODUCT_SORTS, productsQuery } from "@/lib/product-list-url";

const SEARCH_DELAY_MS = 400;

/**
 * Sprint 15 phase 8: the search and sort of the product list. Labelled fields, applied as you type (after a short pause) or on Enter, and on change for the
 * sort, so there is no separate "Apply" step. The URL stays the one place the filters live; the page re-renders on the server.
 */
export function ProductFilters({ basePath, q, status, sort, stock }: { basePath: string; q: string; status: string; sort: string; stock: string }) {
  const router = useRouter();
  const [value, setValue] = useState(q);
  const lastPushed = useRef(q);

  // The address changed from outside (a filter chip was removed): show what is in force. Typing in progress is never overwritten.
  useEffect(() => {
    if (q !== lastPushed.current) {
      lastPushed.current = q;
      setValue(q);
    }
  }, [q]);

  function go(next: { q?: string; sort?: string }) {
    const nextQ = next.q ?? value;
    const query = productsQuery({ q: nextQ.trim(), status, sort: next.sort ?? sort, stock });
    lastPushed.current = nextQ.trim();
    router.replace(query ? `${basePath}?${query}` : basePath, { scroll: false });
  }

  useEffect(() => {
    if (value.trim() === q) return;
    const timer = window.setTimeout(() => go({ q: value }), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <form
      role="search"
      className="flex flex-col gap-3 sm:flex-row sm:items-end"
      onSubmit={(event) => {
        event.preventDefault();
        go({ q: value });
      }}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:max-w-md">
        <label htmlFor="product-search" className="text-sm font-medium">Search products</label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            id="product-search"
            type="search"
            name="q"
            value={value}
            maxLength={PRODUCT_SEARCH_MAX}
            onChange={(event) => setValue(event.target.value)}
            placeholder="Product name"
            className="h-11 pl-9 md:h-9"
            autoComplete="off"
          />
        </div>
      </div>
      <div className="flex flex-col gap-1.5 sm:w-48">
        <label htmlFor="product-sort" className="text-sm font-medium">Sort by</label>
        <select
          id="product-sort"
          name="sort"
          value={sort}
          onChange={(event) => go({ sort: event.target.value })}
          className="h-11 w-full rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:h-9"
        >
          {PRODUCT_SORTS.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>
    </form>
  );
}

