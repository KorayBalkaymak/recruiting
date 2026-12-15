import "server-only";

import { createHash, randomUUID } from "node:crypto";
import { and, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { requireCrmStaff } from "@/lib/auth/crm-access";
import type { StaffUser } from "@/lib/auth/roles";
import { getDb } from "@/lib/db";
import { insertActivityLog, toIso, toIsoRequired } from "@/lib/db/crm";
import { ensureOfferEmailTables } from "@/lib/db/offer-email-schema-compat";
import {
  candidatePortalProfiles,
  candidates,
  companies,
  contacts,
  offerEmailDecisions,
  offerEmails,
  offersCalculations,
  profiles,
  vacancies,
  vacancySubmissions,
} from "@/lib/db/schema";
import { getDemoPortalProfile } from "@/lib/demo/candidate-portal";
import { isDemoMode } from "@/lib/demo/mode";
import { getDemoStore } from "@/lib/demo/store";
import {
  buildOfferCustomerEmail,
  buildOfferEmailDecisionNotice,
  buildOfferEmailReviewNotice,
} from "@/lib/mail/templates";
import { describeMailStatus } from "@/lib/mail/transport";
import { sendMail } from "@/lib/mail/send";
import {
  applyContentChange,
  applyDecision,
  applySubmit,
  canDecideOfferEmailSeat,
  canEditOfferEmail,
  deriveOfferEmailLifecycle,
  emptyApprovalTrack,
  evaluateDecisionAttempt,
  evaluateEditAttempt,
  evaluateReleaseSendAttempt,
  evaluateSendAttempt,
  evaluateSubmitAttempt,
  fingerprintOfferEmailContent,
  offerEmailFailureMessage,
  type ApprovalDecision,
  type ApprovalSeat,
  type ApprovalTrack,
  type ApprovalTrackStatus,
  type OfferEmailActor,
  type OfferEmailApprovalState,
  type OfferEmailContent,
  type StoredOfferAttachment,
} from "@/lib/offers/email-approval";
import { candidateDispatchBlockReason } from "@/lib/candidate/recruiter-workflow";
import {
  defaultOfferDetailsFromRate,
  defaultOfferEmailBodyText,
  extractVacancyAssignmentHints,
  extractVacancyBillingRate,
} from "@/lib/offers/billing-rate-offer";
import { hydrateInterestProfiles, resolveInterestCandidateIds } from "@/lib/offers/interest-profiles";
import type {
  OfferEmailDraftInput,
  OfferEmailPanelView,
  OfferEmailRecord,
  OfferInterestProfile,
} from "@/lib/offers/offer-email-types";

export type { OfferEmailDraftInput, OfferEmailPanelView as OfferEmailPanel, OfferEmailRecord };

function actorFromStaff(staff: StaffUser): OfferEmailActor {
  return { id: staff.id, role: staff.role };
}

function checksumOf(contentBase64: string): string {
  return createHash("sha256").update(contentBase64).digest("hex");
}

function asTrackStatus(value: string | null | undefined): ApprovalTrackStatus {
  if (value === "approved" || value === "rejected") return value;
  return "pending";
}

function normalizeAttachments(input: OfferEmailDraftInput["attachments"], existing: StoredOfferAttachment[]) {
  if (input && input.length > 0) {
    return input.map((item) => ({
      fileName: item.fileName.trim(),
      mimeType: item.mimeType.trim() || "application/octet-stream",
      sizeBytes: item.sizeBytes,
      checksum: checksumOf(item.contentBase64),
      contentBase64: item.contentBase64,
    }));
  }
  return existing;
}

function contentFrom(input: OfferEmailDraftInput, attachments: StoredOfferAttachment[]): OfferEmailContent {
  return {
    recipientEmail: input.recipientEmail,
    recipientName: input.recipientName,
    subject: input.subject,
    body: input.body,
    offerDetails: input.offerDetails,
    attachments: attachments.map(({ fileName, mimeType, sizeBytes, checksum }) => ({
      fileName,
      mimeType,
      sizeBytes,
      checksum,
    })),
  };
}

function stateFromRecord(
  record: OfferEmailRecord,
  assignedKamId: string | null
): OfferEmailApprovalState {
  return {
    version: record.version,
    contentFingerprint: record.contentFingerprint,
    createdBy: record.createdBy,
    assignedKamId,
    kam: record.kam,
    gl: record.gl,
    submittedAt: record.submittedAt,
    sentAt: record.resendId ? record.sentAt : null,
    sendLockAt: record.sendLockAt,
  };
}

function parseStoredAttachments(value: unknown): StoredOfferAttachment[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    if (typeof row.fileName !== "string" || typeof row.contentBase64 !== "string") return [];
    return [
      {
        fileName: row.fileName,
        mimeType: typeof row.mimeType === "string" ? row.mimeType : "application/octet-stream",
        sizeBytes: typeof row.sizeBytes === "number" ? row.sizeBytes : 0,
        checksum: typeof row.checksum === "string" ? row.checksum : checksumOf(row.contentBase64),
        contentBase64: row.contentBase64,
      },
    ];
  });
}

function trackFrom(
  status: string | null | undefined,
  decidedBy: string | null | undefined,
  decidedByName: string | null | undefined,
  decidedAt: string | Date | null | undefined,
  reason: string | null | undefined
): ApprovalTrack {
  return {
    status: asTrackStatus(status),
    decidedBy: decidedBy ?? null,
    decidedByName: decidedByName ?? null,
    decidedAt: decidedAt ? toIso(typeof decidedAt === "string" ? decidedAt : decidedAt) : null,
    reason: reason ?? null,
  };
}

function appBaseUrl(): string {
  return (process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(
    /\/$/,
    ""
  );
}

function reviewUrl(vacancyId: string) {
  return `${appBaseUrl()}/vakanzen/${vacancyId}`;
}

async function notifyQuietly(send: () => Promise<unknown>) {
  try {
    await send();
  } catch {
    // Reviewer/recruiter notices must not block the approval record.
  }
}

function defaultDraftContent(ctx: {
  companyName: string;
  vacancyTitle: string;
  contactName: string;
  contactEmail: string;
  billingRate?: string | null;
  senderName?: string;
  candidateLabel?: string;
}): OfferEmailContent {
  return {
    recipientEmail: ctx.contactEmail,
    recipientName: ctx.contactName,
    subject: `Angebot: ${ctx.vacancyTitle}`,
    body: defaultOfferEmailBodyText({
      contactName: ctx.contactName,
      vacancyTitle: ctx.vacancyTitle,
      billingRate: ctx.billingRate ?? null,
      senderName: ctx.senderName,
    }),
    offerDetails: defaultOfferDetailsFromRate(ctx.billingRate ?? null),
    attachments: [],
  };
}

type VacancyContext = {
  vacancyId: string;
  vacancyTitle: string;
  companyId: string | null;
  companyName: string;
  assignedKamId: string | null;
  assignedKamName: string | null;
  assignedKamEmail: string | null;
  contactName: string;
  contactEmail: string;
  filledCandidateId: string | null;
  candidates: Array<{ id: string; label: string }>;
  interestProfiles: OfferInterestProfile[];
  calculations: Array<{ id: string; label: string }>;
  billingRate: string | null;
  assignmentLocation: string | null;
  assignmentDurationMonths: string | null;
  dispatchBlockReason: string | null;
};

type CandidateDispatchState = {
  id: string;
  claimedById: string | null;
  status: string | null;
  portalStatus: string | null;
};

function uniqueIds(values: Array<string | null | undefined>) {
  return [...new Set(values.filter((value): value is string => Boolean(value && value.trim())))];
}

function firstCandidateDispatchBlock(states: CandidateDispatchState[]) {
  for (const state of states) {
    const reason = candidateDispatchBlockReason(state);
    if (reason) return reason;
  }
  return null;
}

async function loadCandidateDispatchStates(
  ids: Array<string | null | undefined>
): Promise<CandidateDispatchState[]> {
  const unique = uniqueIds(ids);
  if (unique.length === 0) return [];
  if (isDemoMode()) {
    return getDemoStore()
      .candidates.filter((row) => unique.includes(String(row.id)))
      .map((row) => {
        const id = String(row.id);
        return {
          id,
          claimedById: (row.claimed_by_profile_id as string | null) ?? null,
          status: typeof row.status === "string" ? row.status : null,
          portalStatus: getDemoPortalProfile(id)?.status ?? null,
        };
      });
  }

  const db = getDb();
  const { candidatesHaveClaimColumns } = await import("@/lib/db/candidate-schema-compat");
  if (await candidatesHaveClaimColumns()) {
    const rows = await db
      .select({
        id: candidates.id,
        claimedById: candidates.claimedByProfileId,
        status: candidates.status,
        portalStatus: candidatePortalProfiles.status,
      })
      .from(candidates)
      .leftJoin(candidatePortalProfiles, eq(candidatePortalProfiles.candidateId, candidates.id))
      .where(inArray(candidates.id, unique));
    return rows.map((row) => ({
      id: row.id,
      claimedById: row.claimedById,
      status: row.status,
      portalStatus: row.portalStatus ?? null,
    }));
  }

  const rows = await db
    .select({
      id: candidates.id,
      status: candidates.status,
      portalStatus: candidatePortalProfiles.status,
    })
    .from(candidates)
    .leftJoin(candidatePortalProfiles, eq(candidatePortalProfiles.candidateId, candidates.id))
    .where(inArray(candidates.id, unique));
  return rows.map((row) => ({
    id: row.id,
    claimedById: null,
    status: row.status,
    portalStatus: row.portalStatus ?? null,
  }));
}

async function dispatchBlockForCandidates(ids: Array<string | null | undefined>) {
  return firstCandidateDispatchBlock(await loadCandidateDispatchStates(ids));
}

function recordFromDemo(row: Record<string, unknown>, names: Record<string, string>): OfferEmailRecord {
  return {
    id: String(row.id),
    vacancyId: String(row.vacancy_id),
    companyId: (row.company_id as string | null) ?? null,
    candidateId: (row.candidate_id as string | null) ?? null,
    offerCalculationId: (row.offer_calculation_id as string | null) ?? null,
    createdBy: String(row.created_by),
    version: Number(row.version ?? 1),
    contentFingerprint: String(row.content_fingerprint),
    recipientEmail: String(row.recipient_email),
    recipientName: String(row.recipient_name ?? ""),
    companyName: String(row.company_name ?? ""),
    subject: String(row.subject),
    body: String(row.body),
    offerDetails: String(row.offer_details ?? ""),
    attachments: parseStoredAttachments(row.attachments),
    kam: trackFrom(
      String(row.kam_status),
      (row.kam_decided_by as string | null) ?? null,
      row.kam_decided_by ? names[String(row.kam_decided_by)] ?? null : null,
      (row.kam_decided_at as string | null) ?? null,
      (row.kam_reason as string | null) ?? null
    ),
    gl: trackFrom(
      String(row.gl_status),
      (row.gl_decided_by as string | null) ?? null,
      row.gl_decided_by ? names[String(row.gl_decided_by)] ?? null : null,
      (row.gl_decided_at as string | null) ?? null,
      (row.gl_reason as string | null) ?? null
    ),
    submittedAt: (row.submitted_at as string | null) ?? null,
    sendLockAt: (row.send_lock_at as string | null) ?? null,
    sentAt: (row.sent_at as string | null) ?? null,
    sentBy: (row.sent_by as string | null) ?? null,
    resendId: (row.resend_id as string | null) ?? null,
  };
}

function persistableFromRecord(record: OfferEmailRecord) {
  return {
    vacancy_id: record.vacancyId,
    company_id: record.companyId,
    candidate_id: record.candidateId,
    offer_calculation_id: record.offerCalculationId,
    created_by: record.createdBy,
    version: record.version,
    content_fingerprint: record.contentFingerprint,
    recipient_email: record.recipientEmail,
    recipient_name: record.recipientName,
    company_name: record.companyName,
    subject: record.subject,
    body: record.body,
    offer_details: record.offerDetails,
    attachments: record.attachments,
    kam_status: record.kam.status,
    kam_decided_by: record.kam.decidedBy,
    kam_decided_at: record.kam.decidedAt,
    kam_reason: record.kam.reason,
    gl_status: record.gl.status,
    gl_decided_by: record.gl.decidedBy,
    gl_decided_at: record.gl.decidedAt,
    gl_reason: record.gl.reason,
    submitted_at: record.submittedAt,
    send_lock_at: record.sendLockAt,
    sent_at: record.sentAt,
    sent_by: record.sentBy,
    resend_id: record.resendId,
    updated_at: new Date().toISOString(),
  };
}

async function loadDemoContext(vacancyId: string): Promise<VacancyContext> {
  const store = getDemoStore();
  const vacancy = store.vacancies.find((row) => row.id === vacancyId);
  if (!vacancy) throw new Error("Anfrage nicht gefunden.");
  const company = store.companies.find((row) => row.id === vacancy.company_id);
  const contact = store.contacts.find((row) => row.id === vacancy.contact_id);
  const kam = store.profiles.find((row) => row.id === company?.assigned_kam_id);
  const submissions = store.vacancy_submissions.filter((row) => row.vacancy_id === vacancyId);
  const candidateRows = store.candidates.filter((row) =>
    submissions.some((submission) => submission.candidate_id === row.id)
  );
  const calculations = store.offers_calculations.filter(
    (row) => row.vacancy_id === vacancyId || row.company_id === vacancy.company_id
  );
  return {
    vacancyId,
    vacancyTitle: String(vacancy.title ?? "Anfrage"),
    companyId: (vacancy.company_id as string | null) ?? null,
    companyName: String(company?.name ?? ""),
    assignedKamId: (company?.assigned_kam_id as string | null) ?? null,
    assignedKamName: kam ? String(kam.full_name) : null,
    assignedKamEmail: kam ? String(kam.email) : null,
    contactName: contact ? `${contact.first_name ?? ""} ${contact.last_name ?? ""}`.trim() : "",
    contactEmail: contact ? String(contact.email ?? "") : "",
    filledCandidateId: (vacancy.filled_candidate_id as string | null) ?? null,
    candidates: candidateRows.map((row) => ({
      id: String(row.id),
      label: `${row.first_name ?? ""} ${row.last_name ?? ""}`.trim(),
    })),
    interestProfiles: [],
    calculations: calculations.map((row) => ({
      id: String(row.id),
      label: `${row.recommended_hourly_rate ?? "–"} ${row.currency ?? "EUR"}/Std.`,
    })),
    billingRate: extractVacancyBillingRate({
      requirements: typeof vacancy.requirements === "string" ? vacancy.requirements : null,
      budgetMax: (vacancy.budget_max as string | number | null) ?? null,
      currency: typeof vacancy.currency === "string" ? vacancy.currency : "EUR",
    }),
    ...(() => {
      const hints = extractVacancyAssignmentHints({
        requirements: typeof vacancy.requirements === "string" ? vacancy.requirements : null,
        location: typeof vacancy.location === "string" ? vacancy.location : null,
      });
      return {
        assignmentLocation: hints.location,
        assignmentDurationMonths: hints.durationMonths,
      };
    })(),
    dispatchBlockReason: null,
  };
}

async function loadLiveContext(vacancyId: string): Promise<VacancyContext> {
  await ensureOfferEmailTables();
  const db = getDb();
  const [row] = await db
    .select({
      vacancy: vacancies,
      company: companies,
      contact: contacts,
      kamId: profiles.id,
      kamName: profiles.fullName,
      kamEmail: profiles.email,
    })
    .from(vacancies)
    .leftJoin(companies, eq(companies.id, vacancies.companyId))
    .leftJoin(contacts, eq(contacts.id, vacancies.contactId))
    .leftJoin(profiles, eq(profiles.id, companies.assignedKamId))
    .where(eq(vacancies.id, vacancyId))
    .limit(1);
  if (!row) throw new Error("Anfrage nicht gefunden.");

  const submissionCandidates = await db
    .select({
      id: candidates.id,
      firstName: candidates.firstName,
      lastName: candidates.lastName,
      title: candidates.anonymizedTitle,
      location: candidates.location,
      hourlyRateNet: candidates.hourlyRateNet,
      availabilityDate: candidates.availabilityDate,
      anonymizedProfile: candidates.anonymizedProfile,
    })
    .from(candidates)
    .innerJoin(vacancySubmissions, eq(vacancySubmissions.candidateId, candidates.id))
    .where(eq(vacancySubmissions.vacancyId, vacancyId));

  const calcs = await db
    .select({
      id: offersCalculations.id,
      rate: offersCalculations.recommendedHourlyRate,
      currency: offersCalculations.currency,
    })
    .from(offersCalculations)
    .where(
      row.company?.id
        ? eq(offersCalculations.companyId, row.company.id)
        : eq(offersCalculations.vacancyId, vacancyId)
    )
    .orderBy(desc(offersCalculations.createdAt))
    .limit(20);

  return {
    vacancyId,
    vacancyTitle: row.vacancy.title,
    companyId: row.company?.id ?? null,
    companyName: row.company?.name ?? "",
    assignedKamId: row.kamId ?? row.company?.assignedKamId ?? null,
    assignedKamName: row.kamName ?? null,
    assignedKamEmail: row.kamEmail ?? null,
    contactName: row.contact ? `${row.contact.firstName} ${row.contact.lastName}`.trim() : "",
    contactEmail: row.contact?.email ?? "",
    filledCandidateId: row.vacancy.filledCandidateId ?? null,
    candidates: submissionCandidates.map((item) => ({
      id: item.id,
      label: `${item.firstName} ${item.lastName}`.trim(),
    })),
    interestProfiles: [],
    calculations: calcs.map((item) => ({
      id: item.id,
      label: `${item.rate ?? "–"} ${item.currency}/Std.`,
    })),
    billingRate: extractVacancyBillingRate({
      requirements: row.vacancy.requirements,
      budgetMax: row.vacancy.budgetMax,
      currency: row.vacancy.currency,
    }),
    ...(() => {
      const hints = extractVacancyAssignmentHints({
        requirements: row.vacancy.requirements,
        location: row.vacancy.location,
      });
      return {
        assignmentLocation: hints.location,
        assignmentDurationMonths: hints.durationMonths,
      };
    })(),
    dispatchBlockReason: null,
  };
}

async function loadContext(vacancyId: string) {
  return isDemoMode() ? loadDemoContext(vacancyId) : loadLiveContext(vacancyId);
}

async function loadOpenEmail(vacancyId: string): Promise<OfferEmailRecord | null> {
  if (isDemoMode()) {
    const store = getDemoStore();
    const names = Object.fromEntries(store.profiles.map((row) => [String(row.id), String(row.full_name)]));
    const row = store.offer_emails.find((item) => item.vacancy_id === vacancyId && !item.sent_at);
    return row ? recordFromDemo(row, names) : null;
  }
  await ensureOfferEmailTables();
  const db = getDb();
  const [row] = await db
    .select({
      email: offerEmails,
      kamName: profiles.fullName,
    })
    .from(offerEmails)
    .leftJoin(profiles, eq(profiles.id, offerEmails.kamDecidedBy))
    .where(and(eq(offerEmails.vacancyId, vacancyId), isNull(offerEmails.sentAt)))
    .limit(1);
  if (!row) return null;
  return hydrateLiveEmail(row.email, row.kamName);
}

async function loadLatestEmail(vacancyId: string): Promise<OfferEmailRecord | null> {
  if (isDemoMode()) {
    const store = getDemoStore();
    const names = Object.fromEntries(store.profiles.map((row) => [String(row.id), String(row.full_name)]));
    const rows = store.offer_emails.filter((item) => item.vacancy_id === vacancyId);
    const row = [...rows].reverse()[0];
    return row ? recordFromDemo(row, names) : null;
  }
  await ensureOfferEmailTables();
  const db = getDb();
  const [row] = await db
    .select({
      email: offerEmails,
      kamName: profiles.fullName,
    })
    .from(offerEmails)
    .leftJoin(profiles, eq(profiles.id, offerEmails.kamDecidedBy))
    .where(eq(offerEmails.vacancyId, vacancyId))
    .orderBy(desc(offerEmails.updatedAt))
    .limit(1);
  if (!row) return null;
  return hydrateLiveEmail(row.email, row.kamName);
}

async function hydrateLiveEmail(
  email: typeof offerEmails.$inferSelect,
  kamName: string | null
): Promise<OfferEmailRecord> {
  const glProfile = email.glDecidedBy
    ? (
        await getDb()
          .select({ id: profiles.id, fullName: profiles.fullName })
          .from(profiles)
          .where(eq(profiles.id, email.glDecidedBy))
          .limit(1)
      )[0]
    : null;
  return {
    id: email.id,
    vacancyId: email.vacancyId,
    companyId: email.companyId,
    candidateId: email.candidateId,
    offerCalculationId: email.offerCalculationId,
    createdBy: email.createdBy,
    version: email.version,
    contentFingerprint: email.contentFingerprint,
    recipientEmail: email.recipientEmail,
    recipientName: email.recipientName ?? "",
    companyName: email.companyName ?? "",
    subject: email.subject,
    body: email.body,
    offerDetails: email.offerDetails ?? "",
    attachments: parseStoredAttachments(email.attachments),
    kam: trackFrom(
      email.kamStatus,
      email.kamDecidedBy,
      kamName,
      email.kamDecidedAt,
      email.kamReason
    ),
    gl: trackFrom(
      email.glStatus,
      email.glDecidedBy,
      glProfile?.fullName ?? null,
      email.glDecidedAt,
      email.glReason
    ),
    submittedAt: toIso(email.submittedAt),
    sendLockAt: toIso(email.sendLockAt),
    sentAt: toIso(email.sentAt),
    sentBy: email.sentBy,
    resendId: email.resendId,
  };
}

function applyStateToRecord(record: OfferEmailRecord, state: OfferEmailApprovalState): OfferEmailRecord {
  return {
    ...record,
    version: state.version,
    contentFingerprint: state.contentFingerprint,
    kam: state.kam,
    gl: state.gl,
    submittedAt: state.submittedAt,
    sendLockAt: state.sendLockAt,
    sentAt: state.sentAt,
  };
}

async function persistRecord(record: OfferEmailRecord) {
  if (isDemoMode()) {
    const store = getDemoStore();
    const idx = store.offer_emails.findIndex((row) => row.id === record.id);
    const row = { id: record.id, ...persistableFromRecord(record), created_at: new Date().toISOString() };
    if (idx >= 0) store.offer_emails[idx] = { ...store.offer_emails[idx], ...row };
    else store.offer_emails.push(row);
    return;
  }
  await ensureOfferEmailTables();
  const db = getDb();
  await db
    .update(offerEmails)
    .set({
      vacancyId: record.vacancyId,
      companyId: record.companyId,
      candidateId: record.candidateId,
      offerCalculationId: record.offerCalculationId,
      version: record.version,
      contentFingerprint: record.contentFingerprint,
      recipientEmail: record.recipientEmail,
      recipientName: record.recipientName,
      companyName: record.companyName,
      subject: record.subject,
      body: record.body,
      offerDetails: record.offerDetails,
      attachments: record.attachments,
      kamStatus: record.kam.status,
      kamDecidedBy: record.kam.decidedBy,
      kamDecidedAt: record.kam.decidedAt ? new Date(record.kam.decidedAt) : null,
      kamReason: record.kam.reason,
      glStatus: record.gl.status,
      glDecidedBy: record.gl.decidedBy,
      glDecidedAt: record.gl.decidedAt ? new Date(record.gl.decidedAt) : null,
      glReason: record.gl.reason,
      submittedAt: record.submittedAt ? new Date(record.submittedAt) : null,
      sendLockAt: record.sendLockAt ? new Date(record.sendLockAt) : null,
      sentAt: record.sentAt ? new Date(record.sentAt) : null,
      sentBy: record.sentBy,
      resendId: record.resendId,
      updatedAt: new Date(),
    })
    .where(eq(offerEmails.id, record.id));
}

async function insertRecord(record: OfferEmailRecord) {
  if (isDemoMode()) {
    getDemoStore().offer_emails.push({
      id: record.id,
      ...persistableFromRecord(record),
      created_at: new Date().toISOString(),
    });
    return;
  }
  await ensureOfferEmailTables();
  await getDb().insert(offerEmails).values({
    id: record.id,
    vacancyId: record.vacancyId,
    companyId: record.companyId,
    candidateId: record.candidateId,
    offerCalculationId: record.offerCalculationId,
    createdBy: record.createdBy,
    version: record.version,
    contentFingerprint: record.contentFingerprint,
    recipientEmail: record.recipientEmail,
    recipientName: record.recipientName,
    companyName: record.companyName,
    subject: record.subject,
    body: record.body,
    offerDetails: record.offerDetails,
    attachments: record.attachments,
  });
}

async function insertDecision(input: {
  offerEmailId: string;
  version: number;
  fingerprint: string;
  seat: ApprovalSeat;
  decision: ApprovalDecision;
  reason: string | null;
  actorId: string;
}) {
  if (isDemoMode()) {
    getDemoStore().offer_email_decisions.push({
      id: randomUUID(),
      offer_email_id: input.offerEmailId,
      version: input.version,
      content_fingerprint: input.fingerprint,
      seat: input.seat,
      decision: input.decision,
      reason: input.reason,
      actor_id: input.actorId,
      created_at: new Date().toISOString(),
    });
    return;
  }
  await ensureOfferEmailTables();
  await getDb().insert(offerEmailDecisions).values({
    offerEmailId: input.offerEmailId,
    version: input.version,
    contentFingerprint: input.fingerprint,
    seat: input.seat,
    decision: input.decision,
    reason: input.reason,
    actorId: input.actorId,
  });
}

async function logEmailActivity(companyId: string | null, vacancyId: string, content: string, createdBy: string) {
  if (isDemoMode()) {
    getDemoStore().activity_logs.push({
      id: randomUUID(),
      entity_type: companyId ? "company" : "vacancy",
      entity_id: companyId ?? vacancyId,
      type: "email",
      content,
      created_by: createdBy,
      created_at: new Date().toISOString(),
    });
    return;
  }
  await insertActivityLog({
    entityType: companyId ? "company" : "vacancy",
    entityId: companyId ?? vacancyId,
    type: "email",
    content,
    createdBy,
  });
}

async function reviewerEmails(assignedKamEmail: string | null) {
  const recipients: Array<{ email: string; name: string }> = [];
  if (assignedKamEmail) recipients.push({ email: assignedKamEmail, name: "KAM" });
  if (isDemoMode()) {
    for (const row of getDemoStore().profiles) {
      if (row.role === "geschaeftsleitung" && typeof row.email === "string") {
        recipients.push({ email: row.email, name: String(row.full_name ?? "Geschäftsleitung") });
      }
    }
    return recipients;
  }
  const rows = await getDb()
    .select({ email: profiles.email, name: profiles.fullName })
    .from(profiles)
    .where(inArray(profiles.role, ["geschaeftsleitung", "admin"]));
  for (const row of rows) recipients.push({ email: row.email, name: row.name });
  return recipients;
}

function panelFrom(staff: StaffUser, ctx: VacancyContext, email: OfferEmailRecord | null): OfferEmailPanelView {
  const actor = actorFromStaff(staff);
  const seed = email
    ? stateFromRecord(email, ctx.assignedKamId)
    : {
        version: 1,
        contentFingerprint: "",
        createdBy: staff.id,
        assignedKamId: ctx.assignedKamId,
        kam: emptyApprovalTrack(),
        gl: emptyApprovalTrack(),
        submittedAt: null,
        sentAt: null,
        sendLockAt: null,
      };
  const lifecycle = email ? deriveOfferEmailLifecycle(seed) : "draft";
  const createdBy = email?.createdBy ?? staff.id;
  const blocked = Boolean(ctx.dispatchBlockReason);
  return {
    vacancyId: ctx.vacancyId,
    vacancyTitle: ctx.vacancyTitle,
    companyId: ctx.companyId,
    companyName: ctx.companyName,
    assignedKamId: ctx.assignedKamId,
    assignedKamName: ctx.assignedKamName,
    contactName: ctx.contactName,
    contactEmail: ctx.contactEmail,
    senderName: staff.fullName,
    senderEmail: staff.email,
    billingRate: ctx.billingRate,
    assignmentLocation: ctx.assignmentLocation,
    assignmentDurationMonths: ctx.assignmentDurationMonths,
    candidates: ctx.candidates,
    interestProfiles: ctx.interestProfiles,
    calculations: ctx.calculations,
    email,
    lifecycle,
    canEdit: !seed.sentAt && canEditOfferEmail(actor, createdBy),
    canSubmit:
      !blocked &&
      !seed.sentAt &&
      canEditOfferEmail(actor, createdBy) &&
      (lifecycle === "draft" || lifecycle === "rejected"),
    canSend:
      !blocked &&
      Boolean(email) &&
      evaluateSendAttempt({ actor, fingerprint: seed.contentFingerprint, state: seed }).ok,
    canDecideKam: Boolean(email) && canDecideOfferEmailSeat(actor, "kam", seed),
    canDecideGl: Boolean(email) && canDecideOfferEmailSeat(actor, "geschaeftsleitung", seed),
    viewerRole: staff.role,
    mailReady: describeMailStatus().provider === "resend",
    candidateDispatchBlocked: blocked,
    candidateDispatchBlockReason: ctx.dispatchBlockReason,
  };
}

async function withInterestProfiles(
  ctx: VacancyContext,
  email: OfferEmailRecord | null
): Promise<VacancyContext> {
  const ids = await resolveInterestCandidateIds({
    submissionIds: ctx.candidates.map((item) => item.id),
    filledCandidateId: ctx.filledCandidateId,
    emailCandidateId: email?.candidateId ?? null,
    searchText: `${ctx.vacancyTitle}\n${email?.subject ?? ""}\n${email?.body ?? ""}`,
  });
  const interestProfiles = await hydrateInterestProfiles(
    ids,
    email?.candidateId ?? ctx.filledCandidateId
  );
  const extraCandidates = interestProfiles
    .filter((profile) => !ctx.candidates.some((item) => item.id === profile.id))
    .map((profile) => ({
      id: profile.id,
      label: `${profile.firstName} ${profile.lastName}`.trim() || profile.publicName || "Kandidat",
    }));
  const candidates = [...extraCandidates, ...ctx.candidates];
  const dispatchBlockReason = await dispatchBlockForCandidates([
    ...candidates.map((item) => item.id),
    email?.candidateId ?? null,
    ctx.filledCandidateId,
  ]);
  return {
    ...ctx,
    candidates,
    interestProfiles,
    dispatchBlockReason,
  };
}

export async function getOfferEmailPanel(vacancyId: string): Promise<OfferEmailPanelView> {
  const staff = await requireCrmStaff();
  const email = (await loadOpenEmail(vacancyId)) ?? (await loadLatestEmail(vacancyId));
  const ctx = await withInterestProfiles(await loadContext(vacancyId), email);
  return panelFrom(staff, ctx, email);
}

function isOpenApprovalRow(row: {
  submitted_at?: unknown;
  sent_at?: unknown;
  kam_status?: unknown;
  gl_status?: unknown;
}) {
  return Boolean(row.submitted_at) && !row.sent_at && row.kam_status !== "rejected" && row.gl_status !== "rejected";
}

function isQueueLifecycle(
  lifecycle: OfferEmailPanelView["lifecycle"]
): boolean {
  return lifecycle === "pending_approval";
}

export async function listPendingOfferApprovals(): Promise<OfferEmailPanelView[]> {
  const staff = await requireCrmStaff();
  const panels: OfferEmailPanelView[] = [];

  if (isDemoMode()) {
    const store = getDemoStore();
    const names = Object.fromEntries(store.profiles.map((row) => [String(row.id), String(row.full_name)]));
    for (const row of store.offer_emails) {
      if (!isOpenApprovalRow(row) || typeof row.vacancy_id !== "string") continue;
      const email = recordFromDemo(row, names);
      try {
        const ctx = await withInterestProfiles(await loadContext(email.vacancyId), email);
        const panel = panelFrom(staff, ctx, email);
        if (panel.email && !panel.email.sentAt && isQueueLifecycle(panel.lifecycle)) panels.push(panel);
      } catch {
        continue;
      }
    }
    return panels;
  }

  await ensureOfferEmailTables();
  const rows = await getDb()
    .select({
      email: offerEmails,
      kamName: profiles.fullName,
    })
    .from(offerEmails)
    .leftJoin(profiles, eq(profiles.id, offerEmails.kamDecidedBy))
    .where(
      and(
        isNotNull(offerEmails.submittedAt),
        isNull(offerEmails.sentAt),
        sql`${offerEmails.kamStatus} is distinct from 'rejected'`,
        sql`${offerEmails.glStatus} is distinct from 'rejected'`
      )
    )
    .orderBy(desc(offerEmails.submittedAt));

  for (const row of rows) {
    const email = await hydrateLiveEmail(row.email, row.kamName);
    try {
      const ctx = await withInterestProfiles(await loadContext(email.vacancyId), email);
      const panel = panelFrom(staff, ctx, email);
      if (panel.email && !panel.email.sentAt && isQueueLifecycle(panel.lifecycle)) panels.push(panel);
    } catch {
      continue;
    }
  }
  return panels;
}

export async function countActionableOfferApprovals(): Promise<number> {
  const panels = await listPendingOfferApprovals();
  return panels.filter((panel) => panel.canDecideKam || panel.canDecideGl).length;
}

export async function saveOfferEmailDraft(input: OfferEmailDraftInput) {
  const staff = await requireCrmStaff();
  const ctx = await loadContext(input.vacancyId);
  if (!input.recipientEmail.trim() && ctx.contactEmail) {
    input = { ...input, recipientEmail: ctx.contactEmail };
  }
  if (!input.offerDetails.trim() && ctx.billingRate) {
    input = { ...input, offerDetails: defaultOfferDetailsFromRate(ctx.billingRate) };
  }
  const existing = await loadOpenEmail(input.vacancyId);
  const attachments = normalizeAttachments(input.attachments, existing?.attachments ?? []);
  const content = contentFrom(input, attachments);
  const fingerprint = fingerprintOfferEmailContent(content);
  const now = new Date().toISOString();

  if (!existing) {
    const record: OfferEmailRecord = {
      id: randomUUID(),
      vacancyId: ctx.vacancyId,
      companyId: ctx.companyId,
      candidateId: input.candidateId || null,
      offerCalculationId: input.offerCalculationId || null,
      createdBy: staff.id,
      version: 1,
      contentFingerprint: fingerprint,
      recipientEmail: content.recipientEmail,
      recipientName: content.recipientName,
      companyName: ctx.companyName,
      subject: content.subject,
      body: content.body,
      offerDetails: content.offerDetails,
      attachments,
      kam: emptyApprovalTrack(),
      gl: emptyApprovalTrack(),
      submittedAt: null,
      sendLockAt: null,
      sentAt: null,
      sentBy: null,
      resendId: null,
    };
    await insertRecord(record);
    return record.id;
  }

  const state = stateFromRecord(existing, ctx.assignedKamId);
  const edit = evaluateEditAttempt({ actor: actorFromStaff(staff), state });
  if (!edit.ok) throw new Error(offerEmailFailureMessage(edit.reason));
  const nextState = applyContentChange(state, fingerprint);
  const next: OfferEmailRecord = {
    ...applyStateToRecord(existing, nextState),
    candidateId: input.candidateId || null,
    offerCalculationId: input.offerCalculationId || null,
    recipientEmail: content.recipientEmail,
    recipientName: content.recipientName,
    companyName: ctx.companyName,
    subject: content.subject,
    body: content.body,
    offerDetails: content.offerDetails,
    attachments,
  };
  void now;
  await persistRecord(next);
  return next.id;
}

export async function submitOfferEmailForApproval(input: OfferEmailDraftInput) {
  const staff = await requireCrmStaff();
  await saveOfferEmailDraft(input);
  const ctx = await loadContext(input.vacancyId);
  const candidateIds = await resolveInterestCandidateIds({
    submissionIds: ctx.candidates.map((item) => item.id),
    filledCandidateId: ctx.filledCandidateId,
    emailCandidateId: input.candidateId ?? null,
    searchText: `${ctx.vacancyTitle}\n${input.subject}\n${input.body}`,
  });
  const dispatchBlock = await dispatchBlockForCandidates(candidateIds);
  if (dispatchBlock) throw new Error(dispatchBlock);
  const existing = await loadOpenEmail(input.vacancyId);
  if (!existing) throw new Error("E-Mail konnte nicht gespeichert werden.");
  const attachments = existing.attachments;
  const content = contentFrom(input, attachments);
  const state = stateFromRecord(existing, ctx.assignedKamId);
  const attempt = evaluateSubmitAttempt({
    actor: actorFromStaff(staff),
    content,
    state,
  });
  if (!attempt.ok) {
    throw new Error(attempt.message ?? offerEmailFailureMessage(attempt.reason));
  }
  const nextState = applySubmit(state, attempt.fingerprint, new Date().toISOString());
  const next = applyStateToRecord(
    {
      ...existing,
      recipientEmail: content.recipientEmail,
      recipientName: content.recipientName,
      subject: content.subject,
      body: content.body,
      offerDetails: content.offerDetails,
      attachments,
    },
    nextState
  );
  await persistRecord(next);

  const recipients = await reviewerEmails(ctx.assignedKamEmail);
  await Promise.all(
    recipients.map((recipient) =>
      notifyQuietly(() =>
        sendMail(
          buildOfferEmailReviewNotice({
            to: recipient.email,
            reviewerName: recipient.name,
            companyName: ctx.companyName || "Kunde",
            subject: next.subject,
            reviewUrl: reviewUrl(ctx.vacancyId),
          })
        )
      )
    )
  );
  return next.id;
}

export async function decideOfferEmail(input: {
  vacancyId: string;
  seat: ApprovalSeat;
  decision: ApprovalDecision;
  reason?: string;
  fingerprint: string;
}) {
  const staff = await requireCrmStaff();
  const ctx = await loadContext(input.vacancyId);
  const existing = await loadOpenEmail(input.vacancyId);
  if (!existing) throw new Error("Keine Angebots-E-Mail zur Prüfung gefunden.");
  const state = stateFromRecord(existing, ctx.assignedKamId);
  const attempt = evaluateDecisionAttempt({
    actor: actorFromStaff(staff),
    seat: input.seat,
    decision: input.decision,
    reason: input.reason,
    fingerprint: input.fingerprint,
    state,
  });
  if (!attempt.ok) throw new Error(offerEmailFailureMessage(attempt.reason));

  const nextState = applyDecision({
    state,
    seat: input.seat,
    decision: input.decision,
    actor: actorFromStaff(staff),
    actorName: staff.fullName,
    reason: input.reason,
    decidedAt: new Date().toISOString(),
  });
  const next = applyStateToRecord(existing, nextState);
  try {
    await insertDecision({
      offerEmailId: next.id,
      version: next.version,
      fingerprint: next.contentFingerprint,
      seat: input.seat,
      decision: input.decision,
      reason: input.decision === "rejected" ? input.reason?.trim() || null : null,
      actorId: staff.id,
    });
  } catch {
    throw new Error("Für diese Version liegt bereits eine Entscheidung vor.");
  }
  await persistRecord(next);

  const creator = isDemoMode()
    ? getDemoStore().profiles.find((row) => row.id === existing.createdBy)
    : (
        await getDb()
          .select({ email: profiles.email, name: profiles.fullName })
          .from(profiles)
          .where(eq(profiles.id, existing.createdBy))
          .limit(1)
      )[0];
  const creatorEmail = creator
    ? isDemoMode()
      ? String((creator as { email?: string }).email ?? "")
      : (creator as { email: string }).email
    : "";
  const creatorName = creator
    ? isDemoMode()
      ? String((creator as { full_name?: string }).full_name ?? "Recruiter")
      : (creator as { name: string }).name
    : "Recruiter";
  if (creatorEmail) {
    await notifyQuietly(() =>
      sendMail(
        buildOfferEmailDecisionNotice({
          to: creatorEmail,
          recruiterName: creatorName,
          companyName: ctx.companyName || "Kunde",
          subject: existing.subject,
          approved: deriveOfferEmailLifecycle(nextState) !== "rejected" && input.decision === "approved",
          reviewUrl: reviewUrl(ctx.vacancyId),
        })
      )
    );
  }
}

async function dispatchApprovedOfferEmail(input: {
  vacancyId: string;
  fingerprint: string;
  sentBy: string;
  requireRecruiterActor: boolean;
  actor?: OfferEmailActor;
}) {
  const ctx = await loadContext(input.vacancyId);
  const existing = await loadOpenEmail(input.vacancyId);
  if (!existing) throw new Error("Keine Angebots-E-Mail zum Versand gefunden.");
  const candidateIds = await resolveInterestCandidateIds({
    submissionIds: ctx.candidates.map((item) => item.id),
    filledCandidateId: ctx.filledCandidateId,
    emailCandidateId: existing.candidateId,
    searchText: `${ctx.vacancyTitle}\n${existing.subject}\n${existing.body}`,
  });
  const dispatchBlock = await dispatchBlockForCandidates(candidateIds);
  if (dispatchBlock) throw new Error(dispatchBlock);
  const state = stateFromRecord(existing, ctx.assignedKamId);
  const attempt = input.requireRecruiterActor
    ? evaluateSendAttempt({
        actor: input.actor!,
        fingerprint: input.fingerprint,
        state,
      })
    : evaluateReleaseSendAttempt({
        fingerprint: input.fingerprint,
        state,
      });
  if (!attempt.ok) throw new Error(offerEmailFailureMessage(attempt.reason));

  if (isDemoMode() || describeMailStatus().provider !== "resend") {
    throw new Error(
      "Echter Versand ist nicht eingerichtet. In Vercel RESEND_API_KEY und EMAIL_FROM setzen (verifizierte Domain)."
    );
  }

  const locked: OfferEmailRecord = { ...existing, sendLockAt: new Date().toISOString() };
  await persistRecord(locked);

  const result = await sendMail(
    buildOfferCustomerEmail({
      to: existing.recipientEmail,
      subject: existing.subject,
      body: existing.offerDetails
        ? `${existing.body}\n\n---\nAngebotsdetails:\n${existing.offerDetails}`
        : existing.body,
      attachments: existing.attachments.map((attachment) => ({
        filename: attachment.fileName,
        content: attachment.contentBase64,
        contentType: attachment.mimeType,
      })),
    })
  );

  if (!result.ok || result.provider !== "resend" || !result.id) {
    await persistRecord({ ...existing, sendLockAt: null });
    throw new Error(customerMailFailureMessage(result));
  }

  const marked = await markOfferEmailSent({
    id: existing.id,
    sentBy: input.sentBy,
    resendId: result.id,
  });
  if (!marked) {
    await persistRecord({
      ...existing,
      sendLockAt: null,
      sentAt: new Date().toISOString(),
      sentBy: input.sentBy,
      resendId: result.id,
    });
  }

  await logEmailActivity(
    ctx.companyId,
    ctx.vacancyId,
    `Angebots-E-Mail an ${existing.recipientEmail} über Resend versendet.`,
    input.sentBy
  );
}

function customerMailFailureMessage(result: { ok: boolean; provider: string; reason?: string }) {
  if (result.provider === "unavailable" || result.provider === "demo") {
    return "Echter Versand ist nicht eingerichtet. RESEND_API_KEY und EMAIL_FROM (verifizierte Domain) setzen.";
  }
  const reason = result.reason ?? "";
  if (reason.includes("403")) {
    return "Resend hat die Mail abgelehnt. Die Absenderdomain ist oft nicht verifiziert — dann kommt nichts im Kundenpostfach an.";
  }
  if (reason.includes("422")) {
    return "Resend hat die Mail abgelehnt (ungültiger Inhalt oder Empfänger).";
  }
  return "E-Mail-Versand über Resend ist fehlgeschlagen. Die Historie wird nur nach echtem Versand geschrieben.";
}

async function markOfferEmailSent(input: { id: string; sentBy: string; resendId: string }) {
  const sentAt = new Date();
  if (isDemoMode()) {
    const store = getDemoStore();
    const row = store.offer_emails.find((item) => item.id === input.id && !item.sent_at);
    if (!row) return false;
    row.sent_at = sentAt.toISOString();
    row.sent_by = input.sentBy;
    row.resend_id = input.resendId;
    row.send_lock_at = null;
    return true;
  }
  await ensureOfferEmailTables();
  const [updated] = await getDb()
    .update(offerEmails)
    .set({
      sendLockAt: null,
      sentAt,
      sentBy: input.sentBy,
      resendId: input.resendId,
      updatedAt: sentAt,
    })
    .where(and(eq(offerEmails.id, input.id), isNull(offerEmails.sentAt)))
    .returning({ id: offerEmails.id, sentAt: offerEmails.sentAt });
  return Boolean(updated?.sentAt);
}

export async function sendApprovedOfferEmail(input: { vacancyId: string; fingerprint: string }) {
  const staff = await requireCrmStaff();
  await dispatchApprovedOfferEmail({
    vacancyId: input.vacancyId,
    fingerprint: input.fingerprint,
    sentBy: staff.id,
    requireRecruiterActor: true,
    actor: actorFromStaff(staff),
  });
}

export function defaultOfferEmailBody(ctx: {
  companyName: string;
  vacancyTitle: string;
  contactName: string;
  contactEmail: string;
  billingRate?: string | null;
  senderName?: string;
  candidateLabel?: string;
}) {
  return defaultDraftContent(ctx);
}

export function formatSentAt(value: string | null) {
  return value ? toIsoRequired(value) : null;
}
