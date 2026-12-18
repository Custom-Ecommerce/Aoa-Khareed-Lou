"use client";

import { BarChart, Bar, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { formatRs } from "@/lib/format";

/**
 * Sprint 15 phase 9 (D1): the one bar chart of the Analytics page, in its own module so the chart library (recharts) is loaded only when a chart is drawn
 * (`next/dynamic` in the page, with a skeleton of the same height). The page keeps the summary, the table fallback and the colours.
 */
export function DailyBarChart({
  data,
  dataKey,
  config,
  heightClass,
  yWidth,
  money = false,
  tickFormatter,
}: {
  data: ReadonlyArray<Record<string, unknown>>;
  dataKey: string;
  config: ChartConfig;
  /** The fixed height, the same as the loading skeleton's, so nothing moves when the chart arrives. */
  heightClass: string;
  yWidth: number;
  money?: boolean;
  tickFormatter: (value: string) => string;
}) {
  return (
    <ChartContainer config={config} className={heightClass + " w-full"}>
      <BarChart data={data as Array<Record<string, unknown>>} accessibilityLayer={false}>
        <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fontSize: 12 }} tickFormatter={tickFormatter} minTickGap={16} />
        <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12 }} width={yWidth} allowDecimals={money} />
        <ChartTooltip content={<ChartTooltipContent formatter={money ? (value) => formatRs(Number(value)) : undefined} />} />
        <Bar dataKey={dataKey} fill={`var(--color-${dataKey})`} radius={[3, 3, 0, 0]} />
      </BarChart>
    </ChartContainer>
  );
}
