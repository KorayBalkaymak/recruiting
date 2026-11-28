import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicMarketplaceProfile } from "@/lib/queries/public-marketplace";
import { MarketplaceInterestForm } from "@/components/marketing/interest-form";

export const dynamic = "force-dynamic";

export default async function MarketplaceProfilePage({ params }: { params: { id: string } }) {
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

      <main className="flex-1">
        <section className="landing-hero landing-on-dark">
          <div className="landing-wrap py-8 md:py-10">
            <p className="landing-index">{profile.desiredRole || "Profil"}</p>
            <h1 className="landing-ink font-heading mt-2 text-[1.65rem] font-normal tracking-tight sm:text-[1.9rem]">
              {profile.displayName}
            </h1>
            <p className="landing-muted mt-2 text-[14px] leading-6">
              {[profile.city, profile.country].filter(Boolean).join(", ") || "Standort auf Anfrage"}
            </p>
          </div>
        </section>

        <section className="landing-light landing-on-light">
          <div className="landing-wrap py-8 md:py-10">
            {profile.hasExpose ? (
              <a href={`/marktplatz/${profile.id}/profil?preview=1`} className="landing-cta">
                Überarbeitetes Profil öffnen
              </a>
            ) : null}
            <MarketplaceInterestForm candidateId={profile.id} displayName={profile.displayName} />
          </div>
        </section>
      </main>
    </div>
  );
}
