import Link from "next/link";
import { notFound } from "next/navigation";
import { BrandLogo } from "@/components/brand-logo";
import { getPublicMarketplaceProfile } from "@/lib/queries/public-marketplace";
import { MarketplaceInterestForm } from "@/components/marketing/interest-form";

export const dynamic = "force-dynamic";

export default async function MarketplaceInterestPage({ params }: { params: { id: string } }) {
  const profile = await getPublicMarketplaceProfile(params.id);
  if (!profile) notFound();

  return (
    <div className="landing-shell flex min-h-screen flex-col">
      <header className="landing-header landing-on-light">
        <div className="landing-wrap flex h-[6.5rem] items-center justify-between sm:h-28">
          <Link href="/" className="flex items-center">
            <BrandLogo className="h-[4.75rem] w-auto sm:h-24" />
          </Link>
          <Link href="/marktplatz" className="text-[13px] text-ink-muted hover:text-navy">
            Zurück zum Marktplatz
          </Link>
        </div>
      </header>

      <main className="flex-1 landing-light landing-on-light">
        <div className="landing-wrap max-w-[36rem] py-8 md:py-10">
          <MarketplaceInterestForm
            candidateId={profile.id}
            displayName={profile.displayName}
            roleLine={
              [profile.desiredRole, profile.city, profile.country].filter(Boolean).join(" · ") ||
              "Anonymisiertes Profil"
            }
          />
        </div>
      </main>
    </div>
  );
}
