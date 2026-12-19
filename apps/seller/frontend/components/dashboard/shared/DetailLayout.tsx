import type { ReactNode } from "react";

/**
 * Sprint 15 phase 9: a detail page in two columns from 1024 px: the work in the main column (orders, the thread) and the facts and side actions in a
 * 20 rem side panel. On a phone the side panel comes after the main column, unless `asideFirst` (a customer: who they are before what they bought).
 */
export function DetailLayout({ main, aside, asideFirst = false }: { main: ReactNode; aside: ReactNode; asideFirst?: boolean }) {
  return (
    <div data-detail-layout className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
      <div className={"flex min-w-0 flex-col gap-6 " + (asideFirst ? "order-2 lg:order-1" : "")}>{main}</div>
      <aside className={"flex min-w-0 flex-col gap-6 " + (asideFirst ? "order-1 lg:order-2" : "")}>{aside}</aside>
    </div>
  );
}
