import Link from "next/link";
import {
  paginateMarketplace,
  parseMarketplacePage,
  type PublicMarketplaceFilter,
} from "@/lib/marketplace/public-profiles";
import { listPublicMarketplace } from "@/lib/queries/public-marketplace";
import { MarketplaceProfileCard } from "@/components/marketing/marketplace-profile-card";
import { MarketplacePagination } from "@/components/marketing/marketplace-pagination";

export async function MarktplatzPage({
  searchParams,
}: {
  searchParams: PublicMarketplaceFilter;
}) {
  const beruf = searchParams.beruf?.trim() ?? "";
  const q = searchParams.q?.trim() ?? "";
  const { profiles, roles } = await listPublicMarketplace({ beruf, q });
  const listing = paginateMarketplace(profiles, parseMarketplacePage(searchParams.seite));

  return (
    <div className="landing-shell flex min-h-screen flex-col bg-white">
      <header className="border-b border-[#E8E4DC] bg-white">
        <div className="landing-wrap flex h-[4.5rem] items-center justify-between">
          <Link href="/" className="flex items-baseline gap-2.5 text-[#0A111B]">
            <span className="font-heading text-[1.35rem] leading-none tracking-tight">CMS</span>
            <span className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#E4572E]">
              Talents
            </span>
          </Link>
          <Link href="/login" className="text-[13px] text-[#0A111B]/55 transition-colors hover:text-[#0A111B]">
            Recruiter anmelden
          </Link>
        </div>
      </header>

      <main className="flex-1">
        <section className="relative overflow-hidden bg-[linear-gradient(165deg,#0a131c_0%,#102230_48%,#1c3d50_100%)] text-white">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-16 top-0 h-56 w-56 bg-[#E4572E]/20 blur-3xl"
          />
          <div className="landing-wrap relative py-10 md:py-14">
            <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#E4572E]">Marktplatz</p>
            <h1 className="font-heading mt-3 max-w-[16ch] text-[clamp(1.9rem,4vw,3rem)] font-normal leading-[1.05] tracking-[-0.04em]">
              Mandate entdecken
            </h1>
            <p className="mt-4 max-w-[52ch] text-[15px] leading-7 text-white/65">
              Anonymisierte, geprüfte Profile mit überarbeitetem PDF. Lebensläufe und Original-Unterlagen
              bleiben intern.
            </p>
          </div>
        </section>

        <section className="bg-white">
          <div className="landing-wrap py-8 md:py-10">
            <form
              method="get"
              className="flex flex-col gap-4 border border-[#E8E4DC] bg-white p-5 sm:flex-row sm:items-end"
            >
              <label className="flex min-w-0 flex-1 flex-col gap-2">
                <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#0A111B]/55">
                  Beruf
                </span>
                <select
                  name="beruf"
                  defaultValue={beruf}
                  className="h-11 w-full border border-[#E8E4DC] bg-[#F7F4EE] px-3 text-sm text-[#0A111B] outline-none focus:border-[#E4572E]"
                >
                  <option value="">Alle Berufe</option>
                  {roles.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex min-w-0 flex-[1.2] flex-col gap-2">
                <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#0A111B]/55">
                  Suche
                </span>
                <input
                  name="q"
                  type="search"
                  defaultValue={q}
                  placeholder="z. B. TypeScript, Köln, Controlling"
                  className="h-11 w-full border border-[#E8E4DC] bg-[#F7F4EE] px-3 text-sm text-[#0A111B] placeholder:text-[#0A111B]/40 outline-none focus:border-[#E4572E]"
                />
              </label>
              <button
                type="submit"
                className="inline-flex min-h-11 items-center justify-center bg-[#E4572E] px-5 text-[12px] font-semibold uppercase tracking-[0.08em] text-white hover:bg-[#c94a26]"
              >
                Filtern
              </button>
            </form>

            <p className="mt-8 text-[11px] font-medium uppercase tracking-[0.16em] text-[#0A111B]/50">
              {listing.total === 1
                ? "1 freigegebenes Profil"
                : `${listing.total} freigegebene Profile`}
              {listing.total > listing.pageSize
                ? ` · Seite ${listing.page} von ${listing.totalPages}`
                : ""}
            </p>

            {listing.total === 0 ? (
              <div className="mt-5 border border-[#E8E4DC] bg-white px-6 py-14 text-center">
                <p className="font-heading text-xl text-[#0A111B]">Keine passenden Profile</p>
                <p className="mx-auto mt-3 max-w-[42ch] text-[15px] leading-7 text-[#0A111B]/60">
                  Es sind gerade keine freigegebenen Profile für diesen Filter sichtbar. Unser Team
                  veröffentlicht geprüfte Talente, sobald sie freigegeben sind.
                </p>
                <Link
                  href="/marktplatz/anfrage"
                  className="mt-6 inline-flex min-h-11 items-center justify-center bg-[#E4572E] px-5 text-[12px] font-semibold uppercase tracking-[0.08em] text-white hover:bg-[#c94a26]"
                >
                  Trotzdem Anfrage senden
                </Link>
              </div>
            ) : (
              <>
                <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {listing.items.map((profile) => (
                    <li key={profile.id}>
                      <MarketplaceProfileCard profile={profile} />
                    </li>
                  ))}
                </ul>
                <MarketplacePagination
                  page={listing.page}
                  totalPages={listing.totalPages}
                  beruf={beruf}
                  q={q}
                />
              </>
            )}

            <div className="mt-10 flex flex-col items-start gap-4 bg-[linear-gradient(165deg,#0a131c_0%,#102230_48%,#1c3d50_100%)] px-6 py-6 text-white sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#E4572E]">
                  Offene Suche
                </p>
                <p className="mt-2 font-heading text-[1.25rem] tracking-tight">
                  Keinen passenden Kandidaten gefunden?
                </p>
                <p className="mt-1 max-w-[42ch] text-[13px] leading-6 text-white/65">
                  Senden Sie trotzdem eine Anfrage — mit Rolle, Ort und was Sie suchen.
                </p>
              </div>
              <Link
                href="/marktplatz/anfrage"
                className="inline-flex min-h-11 shrink-0 items-center justify-center bg-[#E4572E] px-5 text-[12px] font-semibold uppercase tracking-[0.08em] text-white hover:bg-[#c94a26]"
              >
                Anfrage senden
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[#0a131c] text-white/50">
        <div className="landing-wrap flex flex-col gap-2 py-8 text-[12px] sm:flex-row sm:items-center sm:justify-between">
          <p>CMS Talents</p>
          <p>Internes Recruiting und Kandidatenportal</p>
        </div>
      </footer>
    </div>
  );
}
