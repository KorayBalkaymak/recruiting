"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { candidateLogoutAction } from "@/app/candidate/actions";
import { DeleteCandidateAccountForm } from "@/components/candidate/delete-account-form";
import { cn } from "@/lib/utils";

const links = [
  { href: "/candidate/dashboard", label: "Übersicht" },
  { href: "/candidate/profile", label: "Profil" },
  { href: "/candidate/status", label: "Prüfung" },
];

export function CandidatePortalNav() {
  const pathname = usePathname();

  return (
    <nav className="flex flex-wrap items-center gap-1">
      {links.map((link) => {
        const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={cn(
              "relative px-3 py-2 text-[13px] tracking-wide transition-colors",
              active ? "font-medium text-[#0A111B]" : "text-[#0A111B]/50 hover:text-[#0A111B]"
            )}
          >
            {link.label}
            {active ? (
              <span className="absolute inset-x-3 -bottom-px h-px bg-[#C85A32]" />
            ) : null}
          </Link>
        );
      })}
      <form action={candidateLogoutAction}>
        <button
          type="submit"
          className="px-3 py-2 text-[13px] text-[#0A111B]/40 transition-colors hover:text-[#0A111B]"
        >
          Abmelden
        </button>
      </form>
      <div className="px-3 py-2">
        <DeleteCandidateAccountForm />
      </div>
    </nav>
  );
}
