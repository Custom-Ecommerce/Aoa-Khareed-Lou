"use client";

import { Minus, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatRs } from "@/lib/format";
import { maxQtyOf, parseRupees, type CartLine } from "@/lib/pos-cart";

/** One item of the counter's cart: name, price, quantity and remove. */
export function CartLineRow({ line, locked, onQty, onRemove }: { line: CartLine; locked: boolean; onQty: (qty: number) => void; onRemove: () => void }) {
  return (
    <li className="flex flex-col gap-2 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium" dir="auto">
            {line.title}
          </p>
          <p className="text-sm text-muted-foreground" dir="auto">
            {[line.variantTitle, formatRs(line.unitPrice)].filter(Boolean).join(", ")}
          </p>
        </div>
        <p className="shrink-0 font-semibold tabular-nums">{formatRs(line.unitPrice * line.qty)}</p>
      </div>
      <div className="flex items-center gap-2">
        <Button variant="outline" className="size-12" aria-label={`One less ${line.title}`} disabled={locked} onClick={() => onQty(line.qty - 1)}>
          <Minus aria-hidden="true" />
        </Button>
        <Input
          className="h-12 w-20 text-center text-base tabular-nums"
          inputMode="numeric"
          aria-label={`Quantity of ${line.title}`}
          value={String(line.qty)}
          disabled={locked}
          onChange={(event) => {
            const n = parseRupees(event.target.value);
            if (n !== null) onQty(n);
          }}
        />
        <Button
          variant="outline"
          className="size-12"
          aria-label={`One more ${line.title}`}
          disabled={locked || line.qty >= maxQtyOf(line)}
          onClick={() => onQty(line.qty + 1)}
        >
          <Plus aria-hidden="true" />
        </Button>
        <Button variant="ghost" className="ml-auto size-12" aria-label={`Remove ${line.title}`} disabled={locked} onClick={onRemove}>
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
    </li>
  );
}
