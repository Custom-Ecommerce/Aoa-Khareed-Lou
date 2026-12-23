/**
 * `/stores` — the workspace portal (Blueprint §6.6): every store the seller
 * owns as a card, or a "Create your first store" empty state for a brand-new seller.
 * Sprint 15 phase 9: plain-language copy, one primary action, and a quiet note when the store limit is reached. Lives outside any store, so it needs no store context.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { ArrowRight, Store as StoreIcon } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Surface } from "@/components/shared/Surface";
import { EmptyState } from "@/components/dashboard/shared/EmptyState";
import { PageHeader } from "@/components/dashboard/shared/PageHeader";
import { StatusBadge } from "@/components/dashboard/shared/StatusBadge";
import { VerifyEmailBanner } from "@/components/dashboard/VerifyEmailBanner";
import { WorkspaceShell } from "@/components/dashboard/WorkspaceShell";
import { authFailureView } from "@/components/dashboard/WorkspaceNotice";
import { getDashboardUser, getWorkspace } from "@/lib/dashboard-auth";
import { memberRoleLabel, showsVerifyEmailBanner } from "@/lib/role-access";
import { storeBasePath } from "@/lib/store-routes";
import type { DashboardUser, Workspace, WorkspaceStore } from "@/lib/types/dashboard";

export const metadata: Metadata = { title: "Your stores" };

function StoreCard({ store }: { store: WorkspaceStore }) {
  const address = store.domain || store.slug;
  return (
    <Surface
      as={Link}
      href={storeBasePath(store.id)}
      variant="clay"
      level={2}
      radius="2xl"
      lift
      className="flex h-full flex-col gap-4 p-5 no-underline"
    >
      <div className="flex items-start gap-3">
        <Avatar className="size-11 shrink-0 rounded-xl">
          {store.logoUrl ? <AvatarImage src={store.logoUrl} alt="" className="rounded-xl object-cover" /> : null}
          <AvatarFallback className="rounded-xl bg-primary font-heading text-lg text-primary-foreground">
            {store.name.trim().charAt(0).toUpperCase() || "S"}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-heading text-base font-semibold text-foreground">{store.name}</h2>
          <p className="truncate font-mono text-xs text-muted-foreground">{address}</p>
          {memberRoleLabel(store.role) ? <p className="text-xs text-muted-foreground">Your role: {memberRoleLabel(store.role)}</p> : null}
        </div>
        <StatusBadge status={store.status} className="shrink-0" />
      </div>

      {store.status === "suspended" && store.suspensionNote && (
        <p className="line-clamp-2 text-xs text-muted-foreground">{store.suspensionNote}</p>
      )}

      <span className="mt-auto inline-flex items-center gap-1 text-sm font-medium text-primary-ink">
        Open store <ArrowRight className="size-3.5" aria-hidden="true" />
      </span>
    </Surface>
  );
}

export default async function StoresPortalPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get("markaz-session")?.value;

  let workspace: Workspace;
  let account: DashboardUser | null;
  try {
    workspace = await getWorkspace(token);
    account = await getDashboardUser(token); // the same read as the layout above (React cache)
  } catch (err) {
    return authFailureView(err);
  }

  const { user, stores, limits } = workspace;

  // A new seller, or an owner; a staff member of someone else's store has nothing to verify here.
  const asksToVerify = stores.length === 0 ? account?.emailVerified === false : stores.some((store) => showsVerifyEmailBanner(store.role, account?.emailVerified));

  return (
    <WorkspaceShell user={user}>
      {/* BUG-S16-006: the first screen after sign-up asks for it, not only the pages inside a store. */}
      {asksToVerify ? <VerifyEmailBanner email={user.email} /> : null}
      <PageHeader
        title="Your stores"
        description={
          stores.length === 0
            ? "Create your first store to get started."
            : `Choose a store to manage. ${limits.used} of ${limits.max} store${limits.max === 1 ? "" : "s"} used.`
        }
      >
        {stores.length > 0 && limits.canCreate && (
          <Button className="min-h-11 md:min-h-9" render={<Link href="/stores/new" />}>
            Create a store
          </Button>
        )}
      </PageHeader>

      {stores.length === 0 ? (
        <EmptyState
          title="Create your first store"
          description="Pick a name and a web address. You can add products, payments and delivery after that, and go live when you are ready."
          icon={<StoreIcon className="size-7" strokeWidth={1.5} />}
          action={
            <Button className="min-h-11 md:min-h-9" render={<Link href="/stores/new" />}>
              Create your store
            </Button>
          }
        />
      ) : (
        <>
        {!limits.canCreate ? (
          <p className="mb-4 rounded-xl border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">
            You are using {limits.max === 1 ? "the only store your plan allows" : `all ${limits.max} stores your plan allows`}. To add another, move a store to a bigger plan from its Billing page.
          </p>
        ) : null}
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {stores.map((store) => (
            <li key={store.id} className="min-w-0">
              <StoreCard store={store} />
            </li>
          ))}
        </ul>
        </>
      )}
    </WorkspaceShell>
  );
}
