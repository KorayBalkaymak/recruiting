export const MISSING_DOCUMENTS_TAB = "keine_unterlagen";
export const APPROVED_PORTAL_TAB = "freigegeben";
export const NEW_ARRIVALS_TAB = "neu_eingegangen";
export const RECRUITER_INACTIVITY_DAYS = 3;
export const NEW_IN_RECRUITER_DAYS = 3;
const DAY_MS = 86_400_000;

export function isNewInRecruiterView(
  createdAt: string | Date | null | undefined,
  now: Date = new Date()
) {
  if (!createdAt) return false;
  const created = typeof createdAt === "string" ? new Date(createdAt) : createdAt;
  if (Number.isNaN(created.getTime())) return false;
  return now.getTime() - created.getTime() < NEW_IN_RECRUITER_DAYS * DAY_MS;
}

export function hasRequiredApplicationDocument(input: {
  originalCvCount: number;
  originalCertificateCount?: number;
  cvFilePath: string | null | undefined;
}) {
  const hasCv = input.originalCvCount > 0 || Boolean(input.cvFilePath);
  const hasCertificate = (input.originalCertificateCount ?? 0) > 0;
  return hasCv && hasCertificate;
}

/** Registered portal account without required CV and qualification files. */
export function isRegisteredWithoutUploads(input: {
  hasAccount: boolean;
  originalCvCount: number;
  originalCertificateCount?: number;
  cvFilePath: string | null | undefined;
}) {
  return input.hasAccount && !hasRequiredApplicationDocument(input);
}

export function recruiterInactivity(
  lastRecruiterActionAt: string | Date | null | undefined,
  now: Date = new Date(),
  options?: { portalStatus?: string | null }
): { stale: boolean; days: number | null; label: string | null; lastActionAt: string | null } {
  if (options?.portalStatus === "approved") {
    const last =
      lastRecruiterActionAt == null
        ? null
        : typeof lastRecruiterActionAt === "string"
          ? new Date(lastRecruiterActionAt)
          : lastRecruiterActionAt;
    return {
      stale: false,
      days: last ? Math.floor((now.getTime() - last.getTime()) / DAY_MS) : null,
      label: null,
      lastActionAt: last ? last.toISOString() : null,
    };
  }

  if (!lastRecruiterActionAt) {
    return {
      stale: true,
      days: null,
      label: "Noch nicht bearbeitet",
      lastActionAt: null,
    };
  }

  const last =
    typeof lastRecruiterActionAt === "string" ? new Date(lastRecruiterActionAt) : lastRecruiterActionAt;
  const days = Math.floor((now.getTime() - last.getTime()) / DAY_MS);
  if (days < RECRUITER_INACTIVITY_DAYS) {
    return { stale: false, days, label: null, lastActionAt: last.toISOString() };
  }

  return {
    stale: true,
    days,
    label:
      days === RECRUITER_INACTIVITY_DAYS
        ? "Seit 3 Tagen nicht bearbeitet"
        : `Seit ${days} Tagen nicht bearbeitet`,
    lastActionAt: last.toISOString(),
  };
}

export function firstGivenName(fullName: string) {
  return fullName.trim().split(/\s+/)[0] || fullName;
}

export function candidateDispatchBlockReason(input: {
  claimedById?: string | null;
  status?: string | null;
  portalStatus?: string | null;
}): string | null {
  if (input.status === "inaktiv") {
    return "Inaktive Kandidaten können nicht versendet werden.";
  }
  if (input.portalStatus === "approved") {
    return null;
  }
  if (input.claimedById) {
    return "Dieser Kandidat ist noch in Bearbeitung und kann erst nach Abschluss der Bearbeitung versendet werden.";
  }
  if (input.status === "neu_eingegangen" || input.status === "in_bearbeitung") {
    return "Dieser Kandidat ist noch in Bearbeitung. Versand ist erst möglich, wenn das Profil fertig ist.";
  }
  return null;
}

export function isCandidateReadyToDispatch(input: {
  claimedById?: string | null;
  status?: string | null;
  portalStatus?: string | null;
}) {
  return candidateDispatchBlockReason(input) === null;
}

export function claimStatusLabel(fullName: string) {
  return `In Bearbeitung durch ${fullName}`;
}

export function claimLiveLabel(fullName: string) {
  return `${firstGivenName(fullName)} bearbeitet diesen Kandidaten gerade.`;
}

export function evaluateClaimAttempt(state: { claimedById: string | null }, actorId: string) {
  if (!state.claimedById) return { ok: true as const };
  if (state.claimedById === actorId) return { ok: false as const, reason: "already_yours" as const };
  return { ok: false as const, reason: "claimed_by_other" as const };
}

export function evaluateReleaseAttempt(
  state: { claimedById: string | null },
  actor: { id: string; canForce: boolean }
) {
  if (!state.claimedById) return { ok: false as const, reason: "not_claimed" as const };
  if (state.claimedById === actor.id) return { ok: true as const, mode: "owner" as const };
  if (actor.canForce) return { ok: true as const, mode: "force" as const };
  return { ok: false as const, reason: "forbidden" as const };
}

/** Two recruiters race: only the first matching WHERE claimed_by is null wins. */
export function evaluateConcurrentClaims(firstMatchedRows: number, secondMatchedRows: number) {
  return {
    firstWon: firstMatchedRows === 1,
    secondWon: secondMatchedRows === 1,
    conflict: firstMatchedRows + secondMatchedRows !== 1,
  };
}
