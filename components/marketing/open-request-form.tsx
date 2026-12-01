"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { submitOpenMarketplaceRequestAction } from "@/app/marktplatz/actions";

const fieldClass =
  "h-10 border border-white/30 bg-white px-3 text-[#0A111B] placeholder:text-[#0A111B]/45";

export function MarketplaceOpenRequestForm() {
  const router = useRouter();
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (done) {
    return (
      <div className="bg-[#E4572E] px-5 py-6 text-white">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-white/80">Gesendet</p>
        <p className="mt-2 text-sm leading-6 text-white">
          Danke. Ihre offene Anfrage ist beim Recruiting-Team eingegangen.
        </p>
        <button
          type="button"
          className="mt-5 inline-flex min-h-11 items-center bg-white px-5 text-[13px] font-semibold uppercase tracking-[0.04em] text-[#0A111B]"
          onClick={() => router.push("/marktplatz")}
        >
          Zurück zum Marktplatz
        </button>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-3 bg-[#E4572E] p-5 text-white"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const missing = [
          "companyName",
          "contactName",
          "email",
          "phone",
          "role",
          "location",
          "message",
        ].some((name) => !String(data.get(name) ?? "").trim());
        if (missing) {
          setError("Bitte alle Felder ausfüllen.");
          return;
        }
        startTransition(async () => {
          setError(null);
          const result = await submitOpenMarketplaceRequestAction(data);
          if (!result.ok) {
            setError(result.error);
            return;
          }
          setDone(true);
        });
      }}
    >
      <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-white/80">
        Keinen passenden Kandidaten gefunden
      </p>
      <h1 className="text-[1.45rem] font-normal tracking-tight text-white">Trotzdem Anfrage senden</h1>
      <p className="text-sm leading-6 text-white/85">
        Alle Felder sind Pflichtfelder. Die Anfrage geht an das Recruiting-Team.
      </p>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-white">Firma *</span>
        <input name="companyName" required minLength={2} aria-required="true" className={fieldClass} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-white">Ansprechpartner *</span>
        <input name="contactName" required minLength={2} aria-required="true" className={fieldClass} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-white">E-Mail *</span>
          <input name="email" type="email" required aria-required="true" className={fieldClass} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-white">Telefon *</span>
          <input name="phone" type="tel" required minLength={6} aria-required="true" className={fieldClass} />
        </label>
      </div>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-white">Gesuchte Rolle *</span>
        <input
          name="role"
          required
          minLength={2}
          aria-required="true"
          placeholder="z. B. Projektleiter"
          className={fieldClass}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-white">Einsatzort *</span>
        <input name="location" required minLength={2} aria-required="true" className={fieldClass} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-white">Was suchen Sie? *</span>
        <textarea
          name="message"
          required
          minLength={10}
          aria-required="true"
          rows={5}
          placeholder="Profil, Skills, Zeitraum, Rahmen…"
          className="border border-white/30 bg-white px-3 py-2 text-[#0A111B] placeholder:text-[#0A111B]/45"
        />
      </label>
      {error ? <p className="text-sm text-white">{error}</p> : null}
      <button
        type="submit"
        disabled={isPending}
        className="mt-1 inline-flex min-h-11 items-center justify-center bg-white px-5 text-[13px] font-semibold uppercase tracking-[0.04em] text-[#0A111B] disabled:opacity-50"
      >
        {isPending ? "Wird gesendet…" : "Anfrage senden"}
      </button>
    </form>
  );
}
