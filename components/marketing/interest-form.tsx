"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { submitCompanyInterestAction } from "@/app/marktplatz/actions";
import {
  MarketplaceProjectBriefFields,
  marketplaceProjectFieldsMissing,
} from "@/components/marketing/project-brief-fields";

const fieldClass =
  "h-10 border border-white/30 bg-white px-3 text-[#0A111B] placeholder:text-[#0A111B]/45";

export function MarketplaceInterestForm({
  candidateId,
  displayName,
  roleLine,
  variant = "page",
  onBack,
}: {
  candidateId: string;
  displayName: string;
  roleLine?: string;
  variant?: "page" | "card";
  onBack?: () => void;
}) {
  const router = useRouter();
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const compact = variant === "card";
  const inputClass = compact ? `${fieldClass} h-8 text-[13px]` : fieldClass;

  function goBack() {
    if (onBack) {
      onBack();
      return;
    }
    router.push("/marktplatz");
  }

  if (done) {
    return (
      <div className={`bg-[#C85A32] text-white ${compact ? "flex h-full flex-col justify-center px-3.5 py-3" : "px-5 py-6"}`}>
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-white/80">Gesendet</p>
        <p className={`mt-2 text-white ${compact ? "text-[12px] leading-5" : "text-sm leading-6"}`}>
          Danke. Ihre Anfrage zu {displayName} ist beim Recruiting-Team eingegangen.
        </p>
        <button
          type="button"
          className="mt-4 inline-flex min-h-8 w-full items-center justify-center bg-[#0a131c] px-4 text-[11px] font-semibold uppercase tracking-[0.04em] text-white"
          onClick={goBack}
        >
          {compact ? "Profil wieder anschauen" : "Zurück zum Marktplatz"}
        </button>
      </div>
    );
  }

  return (
    <form
      className={`flex flex-col bg-[#C85A32] text-white ${compact ? "min-h-full gap-1 p-3" : "gap-3 p-5"}`}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const missing =
          ["companyName", "contactName", "email", "phone", "message"].some(
            (name) => !String(data.get(name) ?? "").trim()
          ) || marketplaceProjectFieldsMissing(data);
        if (missing) {
          setError("Bitte alle Felder ausfüllen.");
          return;
        }
        startTransition(async () => {
          setError(null);
          const result = await submitCompanyInterestAction(data);
          if (!result.ok) {
            setError(result.error);
            return;
          }
          setDone(true);
        });
      }}
    >
      <input type="hidden" name="candidateId" value={candidateId} />
      {compact ? (
        <button
          type="button"
          onClick={goBack}
          className="inline-flex min-h-8 w-full items-center justify-center border-2 border-white bg-white px-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#0A111B] hover:bg-white/90"
        >
          ← Profil wieder anschauen
        </button>
      ) : null}
      <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-white/80">
        Interesse an diesem Kandidaten
      </p>
      {compact ? (
        <p className="font-heading text-[0.95rem] leading-tight text-white">{displayName}</p>
      ) : (
        <h1 className="text-[1.45rem] font-normal tracking-tight text-white">{displayName}</h1>
      )}
      {compact ? null : roleLine ? <p className="text-[13px] text-white/80">{roleLine}</p> : null}
      {compact ? (
        <p className="text-[11px] text-white/85">Alle Felder sind Pflichtfelder.</p>
      ) : (
        <p className="text-sm leading-6 text-white/85">
          Alle Felder sind Pflichtfelder. Die Anfrage geht an das Recruiting-Team.
        </p>
      )}
      <label className={`flex flex-col ${compact ? "gap-0.5 text-[11px]" : "gap-1 text-sm"}`}>
        <span className="font-medium text-white">Firma *</span>
        <input name="companyName" required minLength={2} aria-required="true" className={inputClass} />
      </label>
      <label className={`flex flex-col ${compact ? "gap-0.5 text-[11px]" : "gap-1 text-sm"}`}>
        <span className="font-medium text-white">Ansprechpartner *</span>
        <input name="contactName" required minLength={2} aria-required="true" className={inputClass} />
      </label>
      <div className={compact ? "grid grid-cols-2 gap-1.5" : "grid gap-3 sm:grid-cols-2"}>
        <label className={`flex flex-col ${compact ? "gap-0.5 text-[11px]" : "gap-1 text-sm"}`}>
          <span className="font-medium text-white">E-Mail *</span>
          <input name="email" type="email" required aria-required="true" className={inputClass} />
        </label>
        <label className={`flex flex-col ${compact ? "gap-0.5 text-[11px]" : "gap-1 text-sm"}`}>
          <span className="font-medium text-white">Telefon *</span>
          <input name="phone" type="tel" required minLength={6} aria-required="true" className={inputClass} />
        </label>
      </div>
      <MarketplaceProjectBriefFields compact={compact} fieldClass={inputClass} />
      <label className={`flex flex-col ${compact ? "gap-0.5 text-[11px]" : "gap-1 text-sm"}`}>
        <span className="font-medium text-white">Ihre Anfrage *</span>
        <textarea
          name="message"
          required
          minLength={10}
          aria-required="true"
          rows={compact ? 2 : 4}
          placeholder="Wofür suchen Sie dieses Profil?"
          className="border border-white/30 bg-white px-3 py-2 text-[#0A111B] placeholder:text-[#0A111B]/45"
        />
      </label>
      {error ? <p className="text-sm text-white">{error}</p> : null}
      <button
        type="submit"
        disabled={isPending}
        className={`mt-1 inline-flex items-center justify-center bg-white px-5 font-semibold uppercase tracking-[0.04em] text-[#0A111B] disabled:opacity-50 ${
          compact ? "min-h-8 text-[11px]" : "min-h-11 text-[13px]"
        }`}
      >
        {isPending ? "Wird gesendet…" : "Anfrage senden"}
      </button>
    </form>
  );
}
