import Link from "next/link";
import { marketplaceListHref } from "@/lib/marketplace/public-profiles";

export function MarketplacePagination({
  page,
  totalPages,
  beruf,
  q,
}: {
  page: number;
  totalPages: number;
  beruf: string;
  q: string;
}) {
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);

  return (
    <nav
      aria-label="Seiten"
      className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-between"
    >
      <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#0A111B]/50">
        Seite {page} von {totalPages}
      </p>
      <ol className="flex flex-wrap items-center gap-1.5">
        {page > 1 ? (
          <li>
            <Link
              href={marketplaceListHref({ beruf, q, seite: page - 1 })}
              className="inline-flex min-h-10 items-center px-3 text-[12px] text-[#0A111B]/55 hover:text-[#0A111B]"
            >
              Zurück
            </Link>
          </li>
        ) : null}
        {pages.map((n) => (
          <li key={n}>
            <Link
              href={marketplaceListHref({ beruf, q, seite: n })}
              aria-current={n === page ? "page" : undefined}
              className={
                n === page
                  ? "inline-flex min-h-10 min-w-10 items-center justify-center bg-[#E4572E] px-3 text-[12px] font-semibold text-white"
                  : "inline-flex min-h-10 min-w-10 items-center justify-center border border-[#E8E4DC] bg-white px-3 text-[12px] text-[#0A111B]/70 hover:border-[#E4572E] hover:text-[#0A111B]"
              }
            >
              {n}
            </Link>
          </li>
        ))}
        {page < totalPages ? (
          <li>
            <Link
              href={marketplaceListHref({ beruf, q, seite: page + 1 })}
              className="inline-flex min-h-10 items-center px-3 text-[12px] text-[#0A111B]/55 hover:text-[#0A111B]"
            >
              Weiter
            </Link>
          </li>
        ) : null}
      </ol>
    </nav>
  );
}
