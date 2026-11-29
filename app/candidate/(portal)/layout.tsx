import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  CANDIDATE_VERIFY_EMAIL_PATH,
  getAuth,
  getSessionStaff,
  resolveCandidatePortalAccess,
} from "@/lib/auth";
import { CandidatePortalNav } from "@/components/candidate/portal-nav";

export const dynamic = "force-dynamic";

export default async function CandidatePortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const staff = await getSessionStaff();
  if (staff) {
    redirect("/uebersicht");
  }

  const access = await resolveCandidatePortalAccess();
  if (access.status === "unverified") {
    redirect(CANDIDATE_VERIFY_EMAIL_PATH);
  }
  if (access.status === "incomplete") {
    try {
      await getAuth().api.signOut({ headers: headers() });
    } catch {
      // Cookie may already be unusable.
    }
    redirect(
      `/candidate/login?error=${encodeURIComponent(
        "Dein Kandidatenkonto ist unvollständig. Bitte erneut anmelden oder Support kontaktieren."
      )}`
    );
  }
  if (access.status !== "ok") {
    redirect("/candidate/login");
  }
  const candidate = access.user;

  return (
    <div className="min-h-screen bg-[#F7F8FC]">
      <header className="bg-[#080A12] text-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-5 py-5">
          <Link href="/candidate/dashboard" className="flex items-baseline gap-2.5">
            <span className="text-[1.2rem] leading-none tracking-tight">CMS</span>
            <span className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#8B96D9]">
              Talents
            </span>
          </Link>
          <div className="flex flex-wrap items-center gap-6">
            <p className="hidden text-[12px] text-white/45 sm:block">{candidate.fullName}</p>
            <CandidatePortalNav />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-10 md:py-12">{children}</main>
    </div>
  );
}
