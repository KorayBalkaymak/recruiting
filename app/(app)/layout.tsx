import { redirect } from "next/navigation";
import { count, eq } from "drizzle-orm";
import { Sidebar } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { canManageUsers, canReviewOffers, getSessionCandidate, getSessionStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getDb } from "@/lib/db";
import { vacancies } from "@/lib/db/schema";
import { isDemoMode } from "@/lib/demo/mode";

/** Avoid build-time prerender requiring DATABASE_URL on Vercel. */
export const dynamic = "force-dynamic";

async function getOpenRequestsCount() {
  if (isDemoMode()) {
    const supabase = createClient();
    const { count: openRequestsCount } = await supabase
      .from("vacancies")
      .select("id", { count: "exact", head: true })
      .eq("status", "neue_anfrage");
    return openRequestsCount ?? 0;
  }

  const [row] = await getDb()
    .select({ n: count() })
    .from(vacancies)
    .where(eq(vacancies.status, "neue_anfrage"));
  return Number(row?.n ?? 0);
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const candidate = await getSessionCandidate();
  if (candidate) {
    redirect("/candidate/dashboard");
  }

  const staff = await getSessionStaff();
  if (!staff) {
    redirect("/login");
  }

  const reviewer = canReviewOffers(staff.role);
  const openRequestsCount = await getOpenRequestsCount();
  let pendingApprovalsCount = 0;
  if (reviewer) {
    try {
      pendingApprovalsCount = await (
        await import("@/lib/offers/offer-email-service")
      ).countActionableOfferApprovals();
    } catch {
      pendingApprovalsCount = 0;
    }
  }

  return (
    <div className="flex h-dvh max-h-dvh overflow-hidden overscroll-none">
      <Sidebar
        openRequestsCount={openRequestsCount}
        pendingApprovalsCount={pendingApprovalsCount}
        canManageUsers={canManageUsers(staff.role)}
        canReviewOffers={reviewer}
      />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <Header
          currentUser={{
            fullName: staff.fullName,
            email: staff.email,
            role: staff.role,
          }}
        />
        <main
          data-crm-scroll
          className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-y-contain bg-surface-subtle p-4 pb-10 sm:p-6 sm:pb-12 lg:p-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
