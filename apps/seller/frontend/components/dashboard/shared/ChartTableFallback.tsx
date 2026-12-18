import type { ReactNode } from "react";

/**
 * Sprint 15 phase 8: every chart has its numbers as a table, one tap away, for people who cannot see the chart and for anyone who wants the exact figure.
 * A native <details>: no script, keyboard and screen-reader friendly. The table scrolls inside its own box on a phone.
 */
export function ChartTableFallback({ caption, headings, rows }: { caption: string; headings: readonly string[]; rows: readonly (readonly ReactNode[])[] }) {
  return (
    <details className="mt-3 rounded-lg border bg-card text-sm">
      <summary className="flex min-h-11 cursor-pointer items-center px-3 font-medium">Show these numbers as a table</summary>
      <div className="max-h-72 overflow-auto border-t" tabIndex={0} role="region" aria-label={caption}>
        <table className="w-full text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="sticky top-0 bg-muted text-left text-xs text-muted-foreground">
            <tr>
              {headings.map((heading, index) => (
                <th key={heading} scope="col" className={"px-3 py-2 font-medium " + (index > 0 ? "text-right" : "")}>
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index} className="border-t border-border/50">
                {row.map((cell, cellIndex) => (
                  <td key={cellIndex} className={"px-3 py-1.5 " + (cellIndex > 0 ? "text-right tabular-nums" : "")}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
