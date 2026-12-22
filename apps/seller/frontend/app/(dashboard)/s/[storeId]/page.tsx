import Link from "next/link";
import { Plus, Store } from "lucide-react";
import { HomeView } from "@/components/dashboard/home/HomeView";
import { ShareStoreButton } from "@/components/dashboard/home/ShareStoreButton";
import { resolveStorePage } from "@/lib/resolve-store-page";
import { seedHome } from "@/lib/server-seed";
import { storeHref } from "@/lib/store-routes";
import { storeUrl } from "@/lib/store-url";
import { canUse, roleCan, roleSeesMenu } from "@/lib/role-access";

import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/layout/PageContainer";

// The header and its actions are drawn on the server; the figures and lists are read through the cache layer (S12-B3, lib/home-data.ts).

export default async function DashboardOverviewPage({
  params,
}: {
  params: Promise<{ storeId: string }>;
}) {
  // The store comes from the URL — never from `user`.
  const { storeId } = await params;
  const resolved = await resolveStorePage(storeId);
  if (!resolved.ok) return resolved.view;
  const { user, store, token } = resolved.ctx;
  const role = store.role;
  const live = store.status === "active";

  const seesOrders = roleSeesMenu(role, "/orders");
  const seesMoney = canUse(role, "earnings");
  const url = storeUrl(store.slug);
  // The figures are read here for the document itself (see lib/server-seed.ts); moving between pages is answered by the cache.
  const seed = await seedHome(token, storeId, role ?? "none", live);

  return (
    <div className="flex min-w-0 flex-col gap-6">
      {/* ── Header with the three everyday actions ─────────────────────── */}
      <PageHeader title={`Welcome back, ${user.name || "Seller"}`} description={store.name}>
        {roleCan(role, "products.write") ? (
          <Button className="min-h-11" render={<Link href={storeHref(storeId, "/products/new")} />}>
            <Plus className="size-4" aria-hidden="true" />
            Add product
          </Button>
        ) : null}
        {roleSeesMenu(role, "/pos") ? (
          <Button variant="clay-soft" className="min-h-11" render={<Link href={storeHref(storeId, "/pos")} />}>
            <Store className="size-4" aria-hidden="true" />
            New counter sale
          </Button>
        ) : null}
        {live ? <ShareStoreButton url={url} storeName={store.name} /> : null}
      </PageHeader>

      <HomeView
        storeId={storeId}
        storeName={store.name}
        url={url}
        role={role ?? undefined}
        live={live}
        activeTheme={store.activeTheme}
        seesOrders={seesOrders}
        seesMoney={seesMoney}
        seed={seed}
      />
    </div>
  );
}
