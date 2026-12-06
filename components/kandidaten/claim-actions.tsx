"use client";

import { useState, useTransition } from "react";
import { claimCandidate, releaseCandidateClaim } from "@/app/(app)/kandidaten/actions";
import { claimLiveLabel } from "@/lib/candidate/recruiter-workflow";

export function CandidateClaimActions({
  candidateId,
  currentUserId,
  canForceRelease,
  claimedBy,
}: {
  candidateId: string;
  currentUserId: string;
  canForceRelease: boolean;
  claimedBy: { id: string; full_name: string } | null;
}) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const isOwner = claimedBy?.id === currentUserId;
  const isClaimedByOther = Boolean(claimedBy && !isOwner);

  function run(action: () => Promise<{ error?: string }>) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      {claimedBy ? (
        <p className="text-xs text-[#0A111B]/55">
          {isOwner ? "Sie bearbeiten diesen Kandidaten gerade." : claimLiveLabel(claimedBy.full_name)}
        </p>
      ) : null}

      {!claimedBy ? (
        <button
          type="button"
          disabled={isPending}
          onClick={() => run(() => claimCandidate(candidateId))}
          className="inline-flex min-h-10 items-center justify-center bg-[#C85A32] px-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-white hover:bg-[#B04E2B] disabled:opacity-50"
        >
          Kandidat bearbeiten übernehmen
        </button>
      ) : null}

      {isOwner ? (
        <button
          type="button"
          disabled={isPending}
          onClick={() => run(() => releaseCandidateClaim(candidateId))}
          className="inline-flex min-h-10 items-center justify-center border border-[#0A111B] px-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0A111B] hover:bg-[#0A111B] hover:text-white disabled:opacity-50"
        >
          Bearbeitung abschließen
        </button>
      ) : null}

      {isClaimedByOther ? (
        canForceRelease ? (
          <button
            type="button"
            disabled={isPending}
            onClick={() => run(() => releaseCandidateClaim(candidateId))}
            className="inline-flex min-h-10 items-center justify-center border border-[#0A111B] px-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0A111B] hover:bg-[#0A111B] hover:text-white disabled:opacity-50"
          >
            Übernahme aufheben
          </button>
        ) : (
          <button
            type="button"
            disabled
            className="inline-flex min-h-10 items-center justify-center bg-[#C85A32] px-4 text-[11px] font-semibold uppercase tracking-[0.08em] text-white opacity-50"
          >
            Kandidat bearbeiten übernehmen
          </button>
        )
      ) : null}

      {error ? <p className="text-xs text-status-danger">{error}</p> : null}
    </div>
  );
}
