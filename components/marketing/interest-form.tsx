"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { submitCompanyInterestAction } from "@/app/marktplatz/actions";

export function MarketplaceInterestForm({
  candidateId,
  displayName,
}: {
  candidateId: string;
  displayName: string;
}) {
  const router = useRouter();
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (done) {
    return (
      <div className="border border-surface-border bg-white px-5 py-6">
        <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-navy">Gesendet</p>
        <p className="mt-2 text-sm leading-6 text-ink">
          Danke. Ihre Anfrage zu {displayName} ist beim Recruiting-Team eingegangen.
        </p>
        <button type="button" className="landing-cta mt-5" onClick={() => router.push("/marktplatz")}>
          Zurück zum Marktplatz
        </button>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-3 border border-surface-border bg-white p-5"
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
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-ink">Firma</span>
        <input
          name="companyName"
          required
          className="h-10 border border-surface-border bg-surface-subtle px-3 text-ink"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-ink">Ansprechpartner</span>
        <input
          name="contactName"
          required
          className="h-10 border border-surface-border bg-surface-subtle px-3 text-ink"
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-ink">E-Mail</span>
          <input
            name="email"
            type="email"
            required
            className="h-10 border border-surface-border bg-surface-subtle px-3 text-ink"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium text-ink">Telefon</span>
          <input name="phone" className="h-10 border border-surface-border bg-surface-subtle px-3 text-ink" />
        </label>
      </div>
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-ink">Ihre Anfrage</span>
        <textarea
          name="message"
          required
          minLength={10}
          rows={4}
          placeholder="Wofür suchen Sie dieses Profil?"
          className="border border-surface-border bg-surface-subtle px-3 py-2 text-ink"
        />
      </label>
      {error ? <p className="text-sm text-status-danger">{error}</p> : null}
      <button type="submit" className="landing-cta mt-1 w-full sm:w-auto" disabled={isPending}>
        {isPending ? "Wird gesendet…" : "Anfrage senden"}
      </button>
    </form>
  );
}
