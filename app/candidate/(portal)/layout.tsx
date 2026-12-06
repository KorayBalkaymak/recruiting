import Link from "next/link";
import { redirect } from "next/navigation";
import {
  CANDIDATE_VERIFY_EMAIL_PATH,
  getSessionStaff,
  resolveCandidatePortalAccess,
} from "@/lib/auth";
import { BrandLogo } from "@/components/brand-logo";
import { CandidatePortalNav } from "@/components/candidate/portal-nav";

export const dynamic = "force-dynamic";

export default async function CandidatePortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const staff = await getSessionStaff();
  if (staff) {
    redirect("/kandidaten");
  }

  const access = await resolveCandidatePortalAccess();
  if (access.status === "unverified") {
    redirect(CANDIDATE_VERIFY_EMAIL_PATH);
  }
  if (access.status === "incomplete") {
    redirect(
      `/candidate/login?error=${encodeURIComponent(
        "Dein Kandidatenkonto konnte nicht eingerichtet werden. Bitte erneut anmelden oder Support kontaktieren."
      )}`
    );
  }
  if (access.status !== "ok") {
    redirect("/candidate/login");
  }
  const candidate = access.user;

  return (
    <div className="min-h-screen bg-white">
      <header className="bg-[linear-gradient(165deg,#0a131c_0%,#102230_48%,#1c3d50_100%)] text-white">
        <div className="mx-auto flex h-[4.5rem] max-w-5xl items-center justify-between gap-4 overflow-visible px-5">
          <Link href="/candidate/dashboard" className="flex items-center">
            <BrandLogo onDark className="h-[4.75rem] w-auto sm:h-24" />
          </Link>
          <div className="flex flex-wrap items-center gap-6">
            <p className="hidden text-[12px] text-white/55 sm:block">{candidate.fullName}</p>
            <CandidatePortalNav />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-10 md:py-12">{children}</main>
    </div>
  );
}
