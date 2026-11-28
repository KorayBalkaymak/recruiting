"use client";

import { useState, useTransition } from "react";
import { submitCompanyInterestAction } from "@/app/marktplatz/actions";

export function MarketplaceInterestForm({
  candidateId,
  displayName,
}: {
  candidateId: string;
  displayName: string;
}) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <>
      <button type="button" className="landing-cta inline-flex" onClick={() => setOpen(true)}>
        Interesse an diesem Kandidaten
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#050505]/55 p-4">
          <div className="w-full max-w-lg border border-surface-border bg-white p-6 shadow-panel">
            {done ? (
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-navy">Gesendet</p>
                <p className="mt-2 text-sm leading-6 text-ink">
                  Danke. Ihre Anfrage zu {displayName} ist beim Recruiting-Team eingegangen.
                </p>
                <button type="button" className="landing-cta mt-5" onClick={() => setOpen(false)}>
                  Schließen
                </button>
              </div>
            ) : (
              <form
                className="flex flex-col gap-3"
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
                <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-navy">
                  Interesse an {displayName}
                </p>
                <p className="text-sm text-ink-muted">
                  Formular ausfüllen — die Anfrage geht an das Recruiting-Team.
                </p>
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
                    <input
                      name="phone"
                      className="h-10 border border-surface-border bg-surface-subtle px-3 text-ink"
                    />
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
                <div className="flex flex-wrap gap-2 pt-1">
                  <button type="submit" className="landing-cta" disabled={isPending}>
                    {isPending ? "Wird gesendet…" : "Anfrage senden"}
                  </button>
                  <button
                    type="button"
                    className="h-11 px-4 text-[12px] font-semibold uppercase tracking-[0.12em] text-ink-muted"
                    onClick={() => setOpen(false)}
                  >
                    Abbrechen
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
