"use client";

import { useState } from "react";
import { candidateDeleteAccountAction } from "@/app/candidate/actions";
import { cn } from "@/lib/utils";

const CONFIRM_WORD = "löschen";

export function DeleteCandidateAccountForm({
  variant = "page",
}: {
  variant?: "nav" | "page";
}) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const isNav = variant === "nav";
  const matches = typed.trim().toLowerCase() === CONFIRM_WORD;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setTyped("");
          setOpen(true);
        }}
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

      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <button
            type="button"
            aria-label="Abbrechen"
            className="absolute inset-0 bg-[#0A111B]/50"
            onClick={() => setOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-account-title"
            className="relative w-full max-w-md border border-[#E8E4DC] bg-white p-6 shadow-xl"
          >
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#E4572E]">
              Bestätigung
            </p>
            <h2 id="delete-account-title" className="mt-2 text-lg tracking-tight text-[#0A111B]">
              Konto wirklich löschen?
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#0A111B]/60">
              Das entfernt deinen Zugang und dein Profil unwiderruflich. Tippe{" "}
              <span className="font-semibold text-[#0A111B]">{CONFIRM_WORD}</span> ein, um zu
              bestätigen.
            </p>
            <form action={candidateDeleteAccountAction} className="mt-5 flex flex-col gap-4">
              <label className="flex flex-col gap-1.5 text-sm">
                <span className="font-medium text-[#0A111B]">Bestätigung</span>
                <input
                  name="confirm"
                  value={typed}
                  onChange={(event) => setTyped(event.target.value)}
                  autoComplete="off"
                  autoFocus
                  placeholder={CONFIRM_WORD}
                  className="h-11 border border-[#E8E4DC] bg-[#F7F4EE] px-3 text-sm text-[#0A111B] outline-none focus:border-[#E4572E]"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={!matches}
                  className="inline-flex min-h-11 items-center bg-[#E4572E] px-5 text-[12px] font-semibold uppercase tracking-[0.08em] text-white hover:bg-[#c94a26] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Endgültig löschen
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="inline-flex min-h-11 items-center px-4 text-sm text-[#0A111B]/60 hover:text-[#0A111B]"
                >
                  Abbrechen
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
