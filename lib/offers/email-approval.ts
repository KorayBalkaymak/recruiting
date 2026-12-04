export type OfferEmailActor = {
  id: string;
  role: "recruiter" | "kam" | "geschaeftsleitung" | "admin";
};

export type ApprovalTrackStatus = "pending" | "approved" | "rejected";
export type ApprovalSeat = "kam" | "geschaeftsleitung";
export type ApprovalDecision = "approved" | "rejected";

export type OfferEmailLifecycle =
  | "draft"
  | "pending_approval"
  | "kam_approved"
  | "gl_approved"
  | "rejected"
  | "fully_approved"
  | "sent";

export type OfferEmailAttachmentMeta = {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  checksum: string;
};

export type StoredOfferAttachment = OfferEmailAttachmentMeta & {
  contentBase64: string;
};

export type OfferEmailContent = {
  recipientEmail: string;
  recipientName: string;
  subject: string;
  body: string;
  offerDetails: string;
  attachments: OfferEmailAttachmentMeta[];
};

export type ApprovalTrack = {
  status: ApprovalTrackStatus;
  decidedBy: string | null;
  decidedByName: string | null;
  decidedAt: string | null;
  reason: string | null;
};

export type OfferEmailApprovalState = {
  version: number;
  contentFingerprint: string;
  createdBy: string;
  assignedKamId: string | null;
  kam: ApprovalTrack;
  gl: ApprovalTrack;
  submittedAt: string | null;
  sentAt: string | null;
  sendLockAt: string | null;
};

export const OFFER_EMAIL_LIFECYCLE_LABELS: Record<
  OfferEmailLifecycle,
  { label: string; variant: "neutral" | "blue" | "amber" | "green" | "red" }
> = {
  draft: { label: "Entwurf", variant: "neutral" },
  pending_approval: { label: "Wartet auf Freigabe", variant: "blue" },
  kam_approved: { label: "KAM hat freigegeben", variant: "amber" },
  gl_approved: { label: "Geschäftsleitung hat freigegeben", variant: "amber" },
  rejected: { label: "Abgelehnt", variant: "red" },
  fully_approved: { label: "Final freigegeben – Versand möglich", variant: "green" },
  sent: { label: "An Resend übergeben", variant: "green" },
};

export const APPROVAL_TRACK_LABELS: Record<ApprovalTrackStatus, string> = {
  pending: "Ausstehend",
  approved: "Freigegeben",
  rejected: "Abgelehnt",
};

export type OfferApprovalListKind = "none" | "pending" | "approved" | "rejected" | "sent";

export type OfferApprovalListSummary = {
  kind: OfferApprovalListKind;
  label: string;
  variant: "neutral" | "blue" | "green" | "red";
  reason: string | null;
  rejectedSeat: string | null;
};

export function summarizeOfferApprovalForList(input: {
  submittedAt: string | null;
  sentAt: string | null;
  resendId?: string | null;
  kamStatus: string;
  glStatus: string;
  kamReason: string | null;
  glReason: string | null;
}): OfferApprovalListSummary {
  const lifecycle = deriveOfferEmailLifecycle({
    version: 1,
    contentFingerprint: "",
    createdBy: "",
    assignedKamId: null,
    kam: {
      status: input.kamStatus === "approved" || input.kamStatus === "rejected" ? input.kamStatus : "pending",
      decidedBy: null,
      decidedByName: null,
      decidedAt: null,
      reason: input.kamReason,
    },
    gl: {
      status: input.glStatus === "approved" || input.glStatus === "rejected" ? input.glStatus : "pending",
      decidedBy: null,
      decidedByName: null,
      decidedAt: null,
      reason: input.glReason,
    },
    submittedAt: input.submittedAt,
    sentAt: input.resendId ? input.sentAt : null,
    sendLockAt: null,
  });

  if (lifecycle === "rejected") {
    const fromKam = input.kamStatus === "rejected";
    return {
      kind: "rejected",
      label: "Abgelehnt",
      variant: "red",
      reason: (fromKam ? input.kamReason : input.glReason)?.trim() || null,
      rejectedSeat: fromKam ? "KAM" : "Geschäftsleitung",
    };
  }
  if (lifecycle === "sent") {
    return { kind: "sent", label: "Freigegeben", variant: "green", reason: null, rejectedSeat: null };
  }
  if (lifecycle === "fully_approved") {
    return { kind: "approved", label: "Freigegeben", variant: "green", reason: null, rejectedSeat: null };
  }
  if (lifecycle === "pending_approval") {
    return { kind: "pending", label: "Freigabe offen", variant: "blue", reason: null, rejectedSeat: null };
  }
  return { kind: "none", label: "–", variant: "neutral", reason: null, rejectedSeat: null };
}

export function normalizeOfferEmailContent(input: OfferEmailContent): OfferEmailContent {
  const attachments = [...input.attachments]
    .map((item) => ({
      fileName: item.fileName.trim(),
      mimeType: item.mimeType.trim() || "application/octet-stream",
      sizeBytes: item.sizeBytes,
      checksum: item.checksum.trim().toLowerCase(),
    }))
    .sort((a, b) => `${a.fileName}:${a.checksum}`.localeCompare(`${b.fileName}:${b.checksum}`));

  return {
    recipientEmail: input.recipientEmail.trim().toLowerCase(),
    recipientName: input.recipientName.trim(),
    subject: input.subject.trim(),
    body: input.body.replace(/\r\n/g, "\n").trim(),
    offerDetails: input.offerDetails.replace(/\r\n/g, "\n").trim(),
    attachments,
  };
}

export function fingerprintOfferEmailContent(input: OfferEmailContent): string {
  const normalized = normalizeOfferEmailContent(input);
  return JSON.stringify({
    recipientEmail: normalized.recipientEmail,
    recipientName: normalized.recipientName,
    subject: normalized.subject,
    body: normalized.body,
    offerDetails: normalized.offerDetails,
    attachments: normalized.attachments,
  });
}

export function isPlausibleRecipientEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

export function validateOfferEmailContent(input: OfferEmailContent): string | null {
  const normalized = normalizeOfferEmailContent(input);
  if (!isPlausibleRecipientEmail(normalized.recipientEmail)) {
    return "Bitte eine gültige Empfänger-E-Mail angeben.";
  }
  if (!normalized.subject) return "Betreff ist erforderlich.";
  if (!normalized.body) return "E-Mail-Text ist erforderlich.";
  if (normalized.body.length > 50_000) return "E-Mail-Text ist zu lang.";
  if (normalized.attachments.length > 4) return "Maximal vier Anhänge sind erlaubt.";
  for (const attachment of normalized.attachments) {
    if (!attachment.fileName) return "Jeder Anhang braucht einen Dateinamen.";
    if (attachment.sizeBytes > 1_500_000) return `Anhang ${attachment.fileName} ist größer als 1,5 MB.`;
  }
  return null;
}

export function deriveOfferEmailLifecycle(state: OfferEmailApprovalState): OfferEmailLifecycle {
  if (state.sentAt) return "sent";
  if (!state.submittedAt) return "draft";
  if (state.kam.status === "approved" || state.gl.status === "approved") return "fully_approved";
  if (state.kam.status === "rejected" || state.gl.status === "rejected") return "rejected";
  return "pending_approval";
}

export function emptyApprovalTrack(): ApprovalTrack {
  return {
    status: "pending",
    decidedBy: null,
    decidedByName: null,
    decidedAt: null,
    reason: null,
  };
}

export function canActAsAssignedKam(actor: OfferEmailActor, assignedKamId: string | null): boolean {
  if (actor.role !== "kam") return false;
  if (!assignedKamId) return true;
  return actor.id === assignedKamId;
}

export function canActAsManagement(actor: OfferEmailActor): boolean {
  return actor.role === "geschaeftsleitung" || actor.role === "admin";
}

export function canDecideOfferEmailSeat(
  actor: OfferEmailActor,
  seat: ApprovalSeat,
  state: Pick<OfferEmailApprovalState, "createdBy" | "assignedKamId">
): boolean {
  if (actor.id === state.createdBy) return false;
  if (seat === "kam") return canActAsAssignedKam(actor, state.assignedKamId);
  return canActAsManagement(actor);
}

export function canSendApprovedOfferEmail(actor: OfferEmailActor, createdBy: string): boolean {
  return (
    actor.id === createdBy ||
    actor.role === "recruiter" ||
    actor.role === "kam" ||
    actor.role === "geschaeftsleitung" ||
    actor.role === "admin"
  );
}

export function canEditOfferEmail(actor: OfferEmailActor, createdBy: string): boolean {
  return actor.id === createdBy || actor.role === "recruiter" || actor.role === "admin";
}

export type ApprovalAttemptFailure =
  | "already_sent"
  | "not_submitted"
  | "already_rejected"
  | "version_mismatch"
  | "forbidden"
  | "already_decided"
  | "reason_required"
  | "self_approval";

export type SendAttemptFailure =
  | "already_sent"
  | "send_in_progress"
  | "not_approved"
  | "version_mismatch"
  | "forbidden";

export type SubmitAttemptFailure =
  | "already_sent"
  | "forbidden"
  | "invalid_content"
  | "already_pending";

export type EditAttemptFailure = "already_sent" | "forbidden";

const FAILURE_MESSAGES: Record<
  ApprovalAttemptFailure | SendAttemptFailure | SubmitAttemptFailure | EditAttemptFailure,
  string
> = {
  already_sent: "Diese E-Mail wurde bereits versendet.",
  not_submitted: "Die E-Mail wurde noch nicht zur Freigabe eingereicht.",
  already_rejected: "Diese Version wurde bereits abgelehnt.",
  version_mismatch: "Die Freigabe gilt nicht mehr für diese E-Mail-Version.",
  forbidden: "Keine Berechtigung für diese Aktion.",
  already_decided: "Für diese Version liegt bereits eine Entscheidung vor.",
  reason_required: "Eine Ablehnung braucht eine Begründung.",
  self_approval: "Die eigene Angebots-E-Mail darf nicht selbst freigegeben werden.",
  send_in_progress: "Der Versand läuft bereits.",
  not_approved: "Versand erst nach Freigabe durch KAM oder Geschäftsleitung möglich.",
  invalid_content: "E-Mail-Inhalt ist unvollständig.",
  already_pending: "Diese Version wartet bereits auf Freigabe.",
};

export function offerEmailFailureMessage(
  code: ApprovalAttemptFailure | SendAttemptFailure | SubmitAttemptFailure | EditAttemptFailure
): string {
  return FAILURE_MESSAGES[code];
}

export function evaluateDecisionAttempt(input: {
  actor: OfferEmailActor;
  seat: ApprovalSeat;
  decision: ApprovalDecision;
  reason?: string;
  fingerprint: string;
  state: OfferEmailApprovalState;
}): { ok: true } | { ok: false; reason: ApprovalAttemptFailure } {
  if (input.state.sentAt) return { ok: false, reason: "already_sent" };
  if (!input.state.submittedAt) return { ok: false, reason: "not_submitted" };
  if (input.fingerprint !== input.state.contentFingerprint) {
    return { ok: false, reason: "version_mismatch" };
  }
  const hasSeatRole =
    input.seat === "kam"
      ? canActAsAssignedKam(input.actor, input.state.assignedKamId)
      : canActAsManagement(input.actor);
  if (!hasSeatRole) return { ok: false, reason: "forbidden" };
  if (input.actor.id === input.state.createdBy) return { ok: false, reason: "self_approval" };
  const track = input.seat === "kam" ? input.state.kam : input.state.gl;
  if (track.status !== "pending") return { ok: false, reason: "already_decided" };
  if (input.decision === "rejected" && !input.reason?.trim()) {
    return { ok: false, reason: "reason_required" };
  }
  return { ok: true };
}

export function applyDecision(input: {
  state: OfferEmailApprovalState;
  seat: ApprovalSeat;
  decision: ApprovalDecision;
  actor: OfferEmailActor;
  actorName: string;
  reason?: string;
  decidedAt: string;
}): OfferEmailApprovalState {
  const track: ApprovalTrack = {
    status: input.decision,
    decidedBy: input.actor.id,
    decidedByName: input.actorName,
    decidedAt: input.decidedAt,
    reason: input.decision === "rejected" ? input.reason?.trim() || null : null,
  };
  return {
    ...input.state,
    kam: input.seat === "kam" ? track : input.state.kam,
    gl: input.seat === "geschaeftsleitung" ? track : input.state.gl,
  };
}

export function evaluateSubmitAttempt(input: {
  actor: OfferEmailActor;
  content: OfferEmailContent;
  state: OfferEmailApprovalState;
}): { ok: true; fingerprint: string } | { ok: false; reason: SubmitAttemptFailure; message?: string } {
  if (input.state.sentAt) return { ok: false, reason: "already_sent" };
  if (!canEditOfferEmail(input.actor, input.state.createdBy)) return { ok: false, reason: "forbidden" };
  const invalid = validateOfferEmailContent(input.content);
  if (invalid) return { ok: false, reason: "invalid_content", message: invalid };
  const fingerprint = fingerprintOfferEmailContent(input.content);
  const lifecycle = deriveOfferEmailLifecycle({
    ...input.state,
    contentFingerprint: fingerprint,
  });
  if (
    fingerprint === input.state.contentFingerprint &&
    (lifecycle === "pending_approval" ||
      lifecycle === "kam_approved" ||
      lifecycle === "gl_approved" ||
      lifecycle === "fully_approved")
  ) {
    return { ok: false, reason: "already_pending" };
  }
  return { ok: true, fingerprint };
}

export function applySubmit(state: OfferEmailApprovalState, fingerprint: string, submittedAt: string): OfferEmailApprovalState {
  const versionBump = fingerprint !== state.contentFingerprint || state.kam.status !== "pending" || state.gl.status !== "pending";
  return {
    ...state,
    version: versionBump ? state.version + (state.submittedAt ? 1 : 0) : state.version,
    contentFingerprint: fingerprint,
    kam: emptyApprovalTrack(),
    gl: emptyApprovalTrack(),
    submittedAt,
    sentAt: null,
    sendLockAt: null,
  };
}

export function evaluateEditAttempt(input: {
  actor: OfferEmailActor;
  state: OfferEmailApprovalState;
}): { ok: true } | { ok: false; reason: EditAttemptFailure } {
  if (input.state.sentAt) return { ok: false, reason: "already_sent" };
  if (!canEditOfferEmail(input.actor, input.state.createdBy)) return { ok: false, reason: "forbidden" };
  return { ok: true };
}

export function applyContentChange(
  state: OfferEmailApprovalState,
  nextFingerprint: string
): OfferEmailApprovalState {
  if (nextFingerprint === state.contentFingerprint) return state;
  const hadApprovals =
    Boolean(state.submittedAt) ||
    state.kam.status !== "pending" ||
    state.gl.status !== "pending";
  return {
    ...state,
    version: hadApprovals ? state.version + 1 : state.version,
    contentFingerprint: nextFingerprint,
    kam: emptyApprovalTrack(),
    gl: emptyApprovalTrack(),
    submittedAt: null,
    sentAt: null,
    sendLockAt: null,
  };
}

const SEND_LOCK_MS = 2 * 60 * 1000;

export function evaluateReleaseSendAttempt(input: {
  fingerprint: string;
  state: OfferEmailApprovalState;
  now?: number;
}): { ok: true } | { ok: false; reason: SendAttemptFailure } {
  if (input.state.sentAt) return { ok: false, reason: "already_sent" };
  if (input.state.sendLockAt) {
    const lockedAt = Date.parse(input.state.sendLockAt);
    const now = input.now ?? Date.now();
    if (Number.isFinite(lockedAt) && now - lockedAt < SEND_LOCK_MS) {
      return { ok: false, reason: "send_in_progress" };
    }
  }
  if (input.fingerprint !== input.state.contentFingerprint) {
    return { ok: false, reason: "version_mismatch" };
  }
  if (deriveOfferEmailLifecycle(input.state) !== "fully_approved") {
    return { ok: false, reason: "not_approved" };
  }
  return { ok: true };
}

export function evaluateSendAttempt(input: {
  actor: OfferEmailActor;
  fingerprint: string;
  state: OfferEmailApprovalState;
  now?: number;
}): { ok: true } | { ok: false; reason: SendAttemptFailure } {
  if (!canSendApprovedOfferEmail(input.actor, input.state.createdBy)) {
    return { ok: false, reason: "forbidden" };
  }
  return evaluateReleaseSendAttempt(input);
}
