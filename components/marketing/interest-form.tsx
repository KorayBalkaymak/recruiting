"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { submitCompanyInterestAction } from "@/app/marktplatz/actions";

const fieldClass =
  "h-10 border border-white/30 bg-white px-3 text-[#0A111B] placeholder:text-[#0A111B]/45";

export function MarketplaceInterestForm({
  candidateId,
  displayName,
  roleLine,
}: {
  candidateId: string;
  displayName: string;
  roleLine?: string;
}) {
  const router = useRouter();
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (done) {
    return (
      <div className="bg-[#E4572E] px-5 py-6 text-white">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-white/80">Gesendet</p>
        <p className="mt-2 text-sm leading-6 text-white">
          Danke. Ihre Anfrage zu {displayName} ist beim Recruiting-Team eingegangen.
        </p>
        <button
          type="button"
          className="mt-5 inline-flex min-h-11 items-center bg-[#141C6B] px-5 text-[13px] font-semibold uppercase tracking-[0.04em] text-white"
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
      <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-white/80">
        Interesse an diesem Kandidaten
      </p>
      <h1 className="text-[1.45rem] font-normal tracking-tight text-white">{displayName}</h1>
      {roleLine ? <p className="text-[13px] text-white/80">{roleLine}</p> : null}
      <p className="text-sm leading-6 text-white/85">
        Formular ausfüllen — die Anfrage geht an das Recruiting-Team.
      </p>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-white">Firma</span>
        <input name="companyName" required className={fieldClass} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-white">Ansprechpartner</span>
        <input name="contactName" required className={fieldClass} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-white">E-Mail</span>
          <input name="email" type="email" required className={fieldClass} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-white">Telefon</span>
          <input name="phone" className={fieldClass} />
        </label>
      </div>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-white">Ihre Anfrage</span>
        <textarea
          name="message"
          required
          minLength={10}
          rows={4}
          placeholder="Wofür suchen Sie dieses Profil?"
          className="border border-white/30 bg-white px-3 py-2 text-[#0A111B] placeholder:text-[#0A111B]/45"
        />
      </label>
      {error ? <p className="text-sm text-white">{error}</p> : null}
      <button
        type="submit"
        disabled={isPending}
        className="mt-1 inline-flex min-h-11 items-center justify-center bg-[#141C6B] px-5 text-[13px] font-semibold uppercase tracking-[0.04em] text-white disabled:opacity-50"
      >
        {isPending ? "Wird gesendet…" : "Anfrage senden"}
      </button>
    </form>
  );
}
