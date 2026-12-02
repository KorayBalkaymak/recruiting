"use client";

import { useState, useTransition } from "react";
import { candidateDeleteAccountAction } from "@/app/candidate/actions";
import { cn } from "@/lib/utils";

export function DeleteCandidateAccountForm({
  variant = "nav",
}: {
  variant?: "nav" | "page";
}) {
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  const isNav = variant === "nav";

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className={
          isNav
            ? "text-[13px] text-white/45 transition-colors hover:text-white"
            : "text-sm font-medium text-[#E4572E] hover:underline"
        }
      >
        Konto löschen
      </button>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(() => {
            void candidateDeleteAccountAction();
          })
        }
        className={cn(
          "px-3 py-1.5 text-[12px] font-semibold uppercase tracking-[0.08em] text-white bg-[#E4572E] hover:bg-[#c94a26] disabled:opacity-50",
          !isNav && "min-h-10 px-4"
        )}
      >
        {pending ? "Lösche…" : "Endgültig löschen"}
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => setConfirming(false)}
        className={
          isNav
            ? "px-3 py-1.5 text-[12px] text-white/55 hover:text-white disabled:opacity-50"
            : "px-3 py-1.5 text-sm text-[#0A111B]/55 hover:text-[#0A111B] disabled:opacity-50"
        }
      >
        Abbrechen
      </button>
    </div>
  );
}
