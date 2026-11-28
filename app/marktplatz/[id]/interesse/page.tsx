import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicMarketplaceProfile } from "@/lib/queries/public-marketplace";
import { MarketplaceInterestForm } from "@/components/marketing/interest-form";

export const dynamic = "force-dynamic";

export default async function MarketplaceInterestPage({ params }: { params: { id: string } }) {
  const profile = await getPublicMarketplaceProfile(params.id);
  if (!profile) notFound();

  return (
    <div className="landing-shell flex min-h-screen flex-col">
      <header className="landing-header landing-on-light">
        <div className="landing-wrap flex h-[4.5rem] items-center justify-between">
          <Link href="/" className="landing-ink flex items-baseline gap-2.5">
            <span className="font-heading text-[1.35rem] leading-none tracking-tight">CMS</span>
            <span className="landing-gold text-[11px] font-medium uppercase tracking-[0.22em]">
              Talents
            </span>
          </Link>
          <Link href="/marktplatz" className="text-[13px] text-ink-muted hover:text-navy">
            Zurück zum Marktplatz
          </Link>
        </div>
      </header>

      <main className="flex-1 landing-light landing-on-light">
        <div className="landing-wrap max-w-[36rem] py-8 md:py-10">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-navy">
            Interesse an diesem Kandidaten
          </p>
          <h1 className="landing-ink font-heading mt-2 text-[1.45rem] font-normal tracking-tight">
            {profile.displayName}
          </h1>
          <p className="mt-1 text-[13px] text-ink-muted">
            {[profile.desiredRole, profile.city, profile.country].filter(Boolean).join(" · ") ||
              "Anonymisiertes Profil"}
          </p>
          <p className="mt-3 mb-5 max-w-[46ch] text-sm leading-6 text-ink-muted">
            Formular ausfüllen — die Anfrage geht an das Recruiting-Team.
          </p>
          <MarketplaceInterestForm candidateId={profile.id} displayName={profile.displayName} />
        </div>
      </main>
    </div>
  );
}
