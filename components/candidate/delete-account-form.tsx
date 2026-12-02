"use client";

import { candidateDeleteAccountAction } from "@/app/candidate/actions";
import { cn } from "@/lib/utils";

export function DeleteCandidateAccountForm({
  variant = "page",
}: {
  variant?: "nav" | "page";
}) {
  const isNav = variant === "nav";

  return (
    <form
      action={candidateDeleteAccountAction}
      onSubmit={(event) => {
        if (
          !window.confirm(
            "Konto und Profil wirklich unwiderruflich löschen? Du erscheinst danach nicht mehr bei CMS Talents."
          )
        ) {
          event.preventDefault();
        }
      }}
    >
      <button
        type="submit"
        className={
          isNav
            ? "px-3 py-2 text-[13px] text-white/70 transition-colors hover:text-white"
            : cn(
                "inline-flex min-h-11 items-center bg-[#E4572E] px-5 text-[12px] font-semibold uppercase tracking-[0.08em] text-white",
                "hover:bg-[#c94a26]"
              )
        }
      >
        Konto löschen
      </button>
    </form>
  );
}
