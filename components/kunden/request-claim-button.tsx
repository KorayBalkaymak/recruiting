"use client";

import { useState, useTransition } from "react";
import { claimVacancyRequest } from "@/app/(app)/vakanzen/actions";

export function RequestClaimButton({
  vacancyId,
  assignedRecruiterId,
  assignedRecruiterName,
  currentUserId,
}: {
  vacancyId: string;
  assignedRecruiterId: string | null;
  assignedRecruiterName: string | null;
  currentUserId: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const isOwner = assignedRecruiterId === currentUserId;
  const isOther = Boolean(assignedRecruiterId && !isOwner);

  if (isOwner) {
    return (
      <p className="text-sm font-medium text-white">Sie bearbeiten diese Anfrage gerade.</p>
    );
  }

  if (isOther) {
    return (
      <p className="text-sm text-white/80">
        {assignedRecruiterName ?? "Ein Recruiter"} bearbeitet diese Anfrage bereits.
      </p>
    );
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        disabled={isPending}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const result = await claimVacancyRequest(vacancyId);
            if (result?.error) setError(result.error);
          });
        }}
        className="inline-flex min-h-10 items-center bg-white px-4 text-[12px] font-semibold uppercase tracking-[0.04em] text-[#0A111B] disabled:opacity-50"
      >
        {isPending ? "Wird übernommen…" : "Ich bearbeite diese Anfrage"}
      </button>
      {error ? <p className="text-sm text-white">{error}</p> : null}
    </div>
  );
}