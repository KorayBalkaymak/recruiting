import "server-only";

import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  candidatePortalProfiles,
  candidateProfileReviewEvents,
  candidateSearchProfiles,
  candidateTerms,
  candidates,
} from "@/lib/db/schema";
import {
  assertSearchRadius,
  sanitizeTermList,
  type CandidateTermKind,
} from "@/lib/candidate/terms";
import { normalizeTerm } from "@/lib/candidate/terms";
import {
  assertCandidateCanEditProfile,
  candidateEditResetsApproved,
  isStaffTransitionAllowed,
} from "@/lib/candidate/status-transitions";
import { isDemoMode } from "@/lib/demo/mode";
import {
  getDemoPortalProfile,
  getDemoReviewEvents,
  listDemoPortalProfilesForReview,
  replaceDemoTerms,
  upsertDemoPortalProfile,
} from "@/lib/demo/candidate-portal";
import type { PortalProfileStatus } from "@/lib/candidate/portal-types";
import { ConflictError } from "@/lib/auth/conflicts";
import {
  assertCandidateActor,
  assertCandidateOwnsResource,
  assertStaffActor,
} from "@/lib/auth/actor-binding";
import type { CandidateUser, StaffUser } from "@/lib/auth";
import {
  assertExposePdfForApproval,
  assertRequiredCandidateUploads,
} from "@/lib/candidate/cv-upload";
import { assignAnonymizedPublicName } from "@/lib/marketplace/assign-public-name";
import { num } from "@/lib/db/crm";
import {
  notifyCandidatePortalStatus,
  notifyStaffPortalSubmitted,
} from "@/lib/mail/send";

async function safeNotifyCandidateStatus(
  candidateId: string,
  status: PortalProfileStatus,
  note?: string | null
) {
  if (isDemoMode()) return;
  if (status !== "changes_requested" && status !== "approved" && status !== "rejected") {
    return;
  }
  try {
    const db = getDb();
    const [row] = await db
      .select({
        email: candidates.email,
        firstName: candidates.firstName,
      })
      .from(candidates)
      .where(eq(candidates.id, candidateId))
      .limit(1);
    if (!row?.email) return;
    await notifyCandidatePortalStatus({
      to: row.email,
      firstName: row.firstName || "Kandidat",
      status,
      note,
    });
  } catch (error) {
    console.warn("[mail] portal status notify failed", {
      candidateId: "[redacted]",
      status,
      reason: error instanceof Error ? error.message : "unknown",
    });
  }
}

async function safeNotifyStaffSubmission(input: {
  candidateId: string;
  firstName: string;
  lastName: string;
}) {
  if (isDemoMode()) return;
  try {
    await notifyStaffPortalSubmitted({
      candidateId: input.candidateId,
      candidateLabel: `${input.firstName} ${input.lastName}`.trim() || "Kandidat",
    });
  } catch (error) {
    console.warn("[mail] portal submit notify failed", {
      reason: error instanceof Error ? error.message : "unknown",
    });
  }
}

function toDateOnly(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  if (typeof value === "string") {
    const match = value.match(/^(\d{4}-\d{2}-\d{2})/);
    return match?.[1] ?? null;
  }
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  return null;
}

export function isIsoDateOnly(value: string | null | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  return utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day;
}

export type CandidatePortalView = {
  candidateId: string;
  firstName: string;
  lastName: string;
  email: string | null;
  status: PortalProfileStatus;
  summary: string | null;
  yearsExperience: number | null;
  reviewNote: string | null;
  submittedAt: string | null;
  desiredRole: string | null;
  city: string | null;
  postalCode: string | null;
  country: string | null;
  searchRadiusKm: number | null;
  hourlyRateNet: number | null;
  availabilityDate: string | null;
  skills: string[];
  keywords: string[];
  qualifications: string[];
};

export type ProfileSaveInput = {
  firstName: string;
  lastName: string;
  desiredRole: string;
  summary: string;
  yearsExperience: number | null;
  city: string;
  postalCode: string;
  country: string;
  searchRadiusKm: number;
  hourlyRateNet: number | null;
  availabilityDate: string | null;
  skills: string[];
  keywords: string[];
  qualifications: string[];
};

function mapDemoProfile(
  candidateId: string,
  firstName: string,
  lastName: string,
  email: string | null
): CandidatePortalView | null {
  const p = getDemoPortalProfile(candidateId);
  if (!p) return null;
  return {
    candidateId,
    firstName,
    lastName,
    email,
    status: p.status,
    summary: p.summary,
    yearsExperience: p.yearsExperience,
    reviewNote: p.reviewNote,
    submittedAt: p.submittedAt,
    desiredRole: p.desiredRole,
    city: p.city,
    postalCode: p.postalCode,
    country: p.country,
    searchRadiusKm: p.searchRadiusKm,
    hourlyRateNet: p.hourlyRateNet,
    availabilityDate: p.availabilityDate,
    skills: p.skills,
    keywords: p.keywords,
    qualifications: p.qualifications,
  };
}

export async function getCandidatePortalView(
  candidate: CandidateUser
): Promise<CandidatePortalView | null> {
  assertCandidateActor(candidate);
  if (isDemoMode()) {
    return mapDemoProfile(
      candidate.candidateId,
      candidate.fullName.split(" ")[0] ?? "Kandidat",
      candidate.fullName.split(" ").slice(1).join(" ") || "-",
      candidate.email
    );
  }

  const db = getDb();
  const [row] = await db
    .select({
      candidateId: candidates.id,
      firstName: candidates.firstName,
      lastName: candidates.lastName,
      email: candidates.email,
      status: candidatePortalProfiles.status,
      summary: candidatePortalProfiles.summary,
      yearsExperience: candidatePortalProfiles.yearsExperience,
      reviewNote: candidatePortalProfiles.reviewNote,
      submittedAt: candidatePortalProfiles.submittedAt,
      desiredRole: candidateSearchProfiles.desiredRole,
      city: candidateSearchProfiles.city,
      postalCode: candidateSearchProfiles.postalCode,
      country: candidateSearchProfiles.country,
      searchRadiusKm: candidateSearchProfiles.searchRadiusKm,
      hourlyRateNet: candidates.hourlyRateNet,
      availabilityDate: candidates.availabilityDate,
    })
    .from(candidates)
    .innerJoin(
      candidatePortalProfiles,
      eq(candidatePortalProfiles.candidateId, candidates.id)
    )
    .leftJoin(
      candidateSearchProfiles,
      eq(candidateSearchProfiles.candidateId, candidates.id)
    )
    .where(eq(candidates.id, candidate.candidateId))
    .limit(1);

  if (!row) return null;

  const terms = await db
    .select({
      kind: candidateTerms.kind,
      term: candidateTerms.term,
    })
    .from(candidateTerms)
    .where(eq(candidateTerms.candidateId, candidate.candidateId));

  const skills = terms.filter((t) => t.kind === "skill").map((t) => t.term);
  const keywords = terms.filter((t) => t.kind === "keyword").map((t) => t.term);
  const qualifications = terms
    .filter((t) => t.kind === "qualification")
    .map((t) => t.term);

  return {
    candidateId: row.candidateId,
    firstName: row.firstName,
    lastName: row.lastName,
    email: row.email,
    status: row.status,
    summary: row.summary,
    yearsExperience: row.yearsExperience,
    reviewNote: row.reviewNote,
    submittedAt: row.submittedAt?.toISOString() ?? null,
    desiredRole: row.desiredRole,
    city: row.city,
    postalCode: row.postalCode,
    country: row.country,
    searchRadiusKm: row.searchRadiusKm,
    hourlyRateNet: num(row.hourlyRateNet),
    availabilityDate: toDateOnly(row.availabilityDate),
    skills,
    keywords,
    qualifications,
  };
}

async function replaceTermsLive(candidateId: string, kind: CandidateTermKind, terms: string[]) {
  const db = getDb();
  await db
    .delete(candidateTerms)
    .where(and(eq(candidateTerms.candidateId, candidateId), eq(candidateTerms.kind, kind)));
  if (terms.length === 0) return;
  await db.insert(candidateTerms).values(
    terms.map((term) => ({
      candidateId,
      kind,
      term,
      normalized: normalizeTerm(term),
      source: "candidate" as const,
    }))
  );
}

export async function saveCandidateDraft(candidate: CandidateUser, input: ProfileSaveInput) {
  assertCandidateActor(candidate);
  const skills = sanitizeTermList(input.skills, "skill");
  const keywords = sanitizeTermList(input.keywords, "keyword");
  const qualifications = sanitizeTermList(input.qualifications, "qualification");
  assertSearchRadius(input.searchRadiusKm);

  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  if (!firstName || !lastName) throw new Error("Vor- und Nachname sind erforderlich.");

  if (isDemoMode()) {
    const current = getDemoPortalProfile(candidate.candidateId);
    if (!current) throw new Error("Profil nicht gefunden.");
    assertCandidateCanEditProfile(current.status);
    let nextStatus = current.status;
    let statusEvent: { from: PortalProfileStatus | null; to: PortalProfileStatus; note?: string } | undefined;
    if (candidateEditResetsApproved(current.status)) {
      nextStatus = "draft";
      statusEvent = {
        from: "approved",
        to: "draft",
        note: "Profil nach Freigabe bearbeitet — erneute Prüfung erforderlich",
      };
    }
    replaceDemoTerms(candidate.candidateId, "skill", skills);
    replaceDemoTerms(candidate.candidateId, "keyword", keywords);
    replaceDemoTerms(candidate.candidateId, "qualification", qualifications);
    const { getDemoStore } = await import("@/lib/demo/store");
    const crm = getDemoStore().candidates.find((row) => String(row.id) === candidate.candidateId) as
      | Record<string, unknown>
      | undefined;
    if (crm) {
      crm.hourly_rate_net = input.hourlyRateNet;
      crm.availability_date = input.availabilityDate;
    }
    return upsertDemoPortalProfile(
      candidate.candidateId,
      {
        status: nextStatus,
        summary: input.summary.trim() || null,
        yearsExperience: input.yearsExperience,
        desiredRole: input.desiredRole.trim() || null,
        city: input.city.trim() || null,
        postalCode: input.postalCode.trim() || null,
        country: input.country.trim() || "Deutschland",
        searchRadiusKm: input.searchRadiusKm,
        hourlyRateNet: input.hourlyRateNet,
        availabilityDate: input.availabilityDate,
        skills,
        keywords,
        qualifications,
      },
      { accountId: candidate.accountId },
      statusEvent
    );
  }

  const hourlyRateNet = input.hourlyRateNet;
  const availabilityDate = input.availabilityDate && isIsoDateOnly(input.availabilityDate)
    ? input.availabilityDate
    : null;

  const db = getDb();
  const [portal] = await db
    .select({ status: candidatePortalProfiles.status })
    .from(candidatePortalProfiles)
    .where(eq(candidatePortalProfiles.candidateId, candidate.candidateId))
    .limit(1);
  if (!portal) throw new Error("Profil nicht gefunden.");
  assertCandidateCanEditProfile(portal.status);

  const resetsApproved = candidateEditResetsApproved(portal.status);
  const summary = input.summary.trim() || null;
  const yearsExperience = input.yearsExperience;

  if (resetsApproved) {
    /**
     * Atomic approved → draft + review event (Neon HTTP single statement).
     * Content fields are updated in the same UPDATE so a failed event cannot leave
     * a silent content change on an still-approved profile.
     */
    const result = await db.execute(sql`
      WITH updated AS (
        UPDATE candidate_portal_profiles
        SET
          status = 'draft'::portal_profile_status,
          summary = ${summary},
          years_experience = ${yearsExperience},
          updated_at = now()
        WHERE candidate_id = ${candidate.candidateId}::uuid
          AND status = 'approved'::portal_profile_status
        RETURNING candidate_id
      )
      INSERT INTO candidate_profile_review_events (
        candidate_id,
        actor_candidate_account_id,
        from_status,
        to_status,
        note
      )
      SELECT
        updated.candidate_id,
        ${candidate.accountId}::uuid,
        'approved'::portal_profile_status,
        'draft'::portal_profile_status,
        ${"Profil nach Freigabe bearbeitet — erneute Prüfung erforderlich"}
      FROM updated
      RETURNING id
    `);
    const rows = Array.isArray(result)
      ? result
      : ((result as { rows?: unknown[] }).rows ?? []);
    if (rows.length === 0) {
      throw new ConflictError();
    }
  } else {
    // Conditional status guard: refuse silent edits if status raced to submitted/in_review.
    const [locked] = await db
      .update(candidatePortalProfiles)
      .set({
        status: portal.status,
        summary,
        yearsExperience,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(candidatePortalProfiles.candidateId, candidate.candidateId),
          eq(candidatePortalProfiles.status, portal.status)
        )
      )
      .returning({ candidateId: candidatePortalProfiles.candidateId });

    if (!locked) {
      throw new ConflictError();
    }
  }

  await db
    .update(candidates)
    .set({
      firstName,
      lastName,
      location: input.city.trim() || null,
      hourlyRateNet: hourlyRateNet != null ? String(hourlyRateNet) : null,
      availabilityDate,
      updatedAt: new Date(),
    })
    .where(eq(candidates.id, candidate.candidateId));

  await db
    .insert(candidateSearchProfiles)
    .values({
      candidateId: candidate.candidateId,
      desiredRole: input.desiredRole.trim() || null,
      city: input.city.trim() || null,
      postalCode: input.postalCode.trim() || null,
      country: input.country.trim() || "Deutschland",
      searchRadiusKm: input.searchRadiusKm,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: candidateSearchProfiles.candidateId,
      set: {
        desiredRole: input.desiredRole.trim() || null,
        city: input.city.trim() || null,
        postalCode: input.postalCode.trim() || null,
        country: input.country.trim() || "Deutschland",
        searchRadiusKm: input.searchRadiusKm,
        updatedAt: new Date(),
      },
    });

  await replaceTermsLive(candidate.candidateId, "skill", skills);
  await replaceTermsLive(candidate.candidateId, "keyword", keywords);
  await replaceTermsLive(candidate.candidateId, "qualification", qualifications);
}

function skillTermsForSubmit(view: { skills: string[]; keywords?: string[] }) {
  const skills = view.skills.map((s) => s.trim()).filter(Boolean);
  if (skills.length > 0) return skills;
  return (view.keywords ?? []).map((s) => s.trim()).filter(Boolean);
}

function validateForSubmit(view: {
  firstName: string;
  lastName: string;
  email: string | null;
  desiredRole: string | null;
  summary: string | null;
  yearsExperience: number | null;
  city: string | null;
  postalCode: string | null;
  searchRadiusKm: number | null;
  hourlyRateNet?: number | null;
  availabilityDate?: string | null;
  skills: string[];
  keywords?: string[];
}) {
  if (!view.firstName.trim() || !view.lastName.trim()) {
    throw new Error("Vor- und Nachname sind erforderlich.");
  }
  if (!view.email?.trim()) throw new Error("E-Mail ist erforderlich.");
  if (!view.desiredRole?.trim()) throw new Error("Gewünschte Tätigkeit ist erforderlich.");
  if (!view.summary?.trim()) throw new Error("Kurzprofil ist erforderlich.");
  if (view.yearsExperience == null || !Number.isFinite(view.yearsExperience)) {
    throw new Error("Berufserfahrung ist erforderlich.");
  }
  if (!view.city?.trim()) throw new Error("Stadt ist erforderlich.");
  if (!view.postalCode?.trim()) throw new Error("PLZ ist erforderlich.");
  if (view.searchRadiusKm == null) throw new Error("Suchradius ist erforderlich.");
  assertSearchRadius(view.searchRadiusKm);
  if (skillTermsForSubmit(view).length < 1) {
    throw new Error("Mindestens ein Skill oder ein Schlagwort ist erforderlich.");
  }
  if (view.hourlyRateNet == null || !Number.isFinite(view.hourlyRateNet) || view.hourlyRateNet <= 0) {
    throw new Error("Stundensatz (netto) ist erforderlich.");
  }
  if (!isIsoDateOnly(view.availabilityDate ?? null)) {
    throw new Error("Verfügbar ab ist erforderlich.");
  }
}

export async function submitCandidateProfile(candidate: CandidateUser) {
  assertCandidateActor(candidate);
  if (isDemoMode()) {
    const current = getDemoPortalProfile(candidate.candidateId);
    if (!current) throw new Error("Profil nicht gefunden.");
    if (!["draft", "changes_requested"].includes(current.status)) {
      throw new Error("Profil kann in diesem Status nicht eingereicht werden.");
    }
    validateForSubmit({
      firstName: candidate.fullName.split(" ")[0] ?? candidate.fullName,
      lastName: candidate.fullName.split(" ").slice(1).join(" ") || "-",
      email: candidate.email,
      desiredRole: current.desiredRole,
      summary: current.summary,
      yearsExperience: current.yearsExperience,
      city: current.city,
      postalCode: current.postalCode,
      searchRadiusKm: current.searchRadiusKm,
      hourlyRateNet: current.hourlyRateNet,
      availabilityDate: current.availabilityDate,
      skills: current.skills,
      keywords: current.keywords,
    });
    await assertRequiredCandidateUploads(candidate);
    return upsertDemoPortalProfile(
      candidate.candidateId,
      { status: "submitted", submittedAt: new Date().toISOString(), reviewNote: null },
      { accountId: candidate.accountId },
      {
        from: current.status,
        to: "submitted",
        note: "Profil zur Prüfung eingereicht",
      }
    );
  }

  const view = await getCandidatePortalView(candidate);
  if (!view) throw new Error("Profil nicht gefunden.");
  if (!["draft", "changes_requested"].includes(view.status)) {
    throw new Error("Profil kann in diesem Status nicht eingereicht werden.");
  }
  validateForSubmit(view);
  await assertRequiredCandidateUploads(candidate);

  const db = getDb();
  const skillsForSubmit = skillTermsForSubmit(view);
  if (view.skills.length === 0 && skillsForSubmit.length > 0) {
    await replaceTermsLive(candidate.candidateId, "skill", skillsForSubmit);
  }
  const result = await db.execute(sql`
    WITH updated AS (
      UPDATE candidate_portal_profiles
      SET
        status = 'submitted'::portal_profile_status,
        submitted_at = now(),
        review_note = null,
        updated_at = now()
      WHERE candidate_id = ${candidate.candidateId}::uuid
        AND status = ${view.status}::portal_profile_status
      RETURNING candidate_id
    )
    INSERT INTO candidate_profile_review_events (
      candidate_id,
      actor_candidate_account_id,
      from_status,
      to_status,
      note
    )
    SELECT
      updated.candidate_id,
      ${candidate.accountId}::uuid,
      ${view.status}::portal_profile_status,
      'submitted'::portal_profile_status,
      ${"Profil zur Prüfung eingereicht"}
    FROM updated
    RETURNING id
  `);

  const rows = Array.isArray(result)
    ? result
    : ((result as { rows?: unknown[] }).rows ?? []);
  if (rows.length === 0) {
    throw new ConflictError();
  }

  await safeNotifyStaffSubmission({
    candidateId: candidate.candidateId,
    firstName: view.firstName,
    lastName: view.lastName,
  });
}

export async function listPortalProfilesForStaff(staff: StaffUser) {
  assertStaffActor(staff);
  if (isDemoMode()) {
    const { getDemoCandidateAccounts } = await import("@/lib/demo/candidate-accounts");
    const accounts = getDemoCandidateAccounts();
    return listDemoPortalProfilesForReview().map((p) => {
      const account = accounts.find((a) => a.candidateId === p.candidateId);
      return {
        candidateId: p.candidateId,
        firstName: account?.firstName ?? "Kandidat",
        lastName: account?.lastName ?? "-",
        email: account?.email ?? null,
        status: p.status,
        desiredRole: p.desiredRole,
        city: p.city,
        submittedAt: p.submittedAt,
      };
    });
  }

  const db = getDb();
  const rows = await db
    .select({
      candidateId: candidates.id,
      firstName: candidates.firstName,
      lastName: candidates.lastName,
      email: candidates.email,
      status: candidatePortalProfiles.status,
      desiredRole: candidateSearchProfiles.desiredRole,
      city: candidateSearchProfiles.city,
      submittedAt: candidatePortalProfiles.submittedAt,
    })
    .from(candidatePortalProfiles)
    .innerJoin(candidates, eq(candidates.id, candidatePortalProfiles.candidateId))
    .leftJoin(
      candidateSearchProfiles,
      eq(candidateSearchProfiles.candidateId, candidates.id)
    )
    .where(
      inArray(candidatePortalProfiles.status, [
        "submitted",
        "in_review",
        "changes_requested",
        "approved",
        "rejected",
      ])
    )
    .orderBy(desc(candidatePortalProfiles.updatedAt));

  return rows.map((r) => ({
    ...r,
    submittedAt: r.submittedAt?.toISOString() ?? null,
  }));
}

export async function getPortalProfileForStaff(staff: StaffUser, candidateId: string) {
  assertStaffActor(staff);
  if (!candidateId.trim()) return null;
  if (isDemoMode()) {
    const { getDemoCandidateAccounts } = await import("@/lib/demo/candidate-accounts");
    const match = getDemoCandidateAccounts().find((a) => a.candidateId === candidateId);
    const profile = getDemoPortalProfile(candidateId);
    if (!profile) return null;
    return {
      ...(mapDemoProfile(
        candidateId,
        match?.firstName ?? "Kandidat",
        match?.lastName ?? "-",
        match?.email ?? null
      ) as CandidatePortalView),
      events: getDemoReviewEvents(candidateId),
    };
  }

  const db = getDb();
  const [row] = await db
    .select({
      candidateId: candidates.id,
      firstName: candidates.firstName,
      lastName: candidates.lastName,
      email: candidates.email,
      status: candidatePortalProfiles.status,
      summary: candidatePortalProfiles.summary,
      yearsExperience: candidatePortalProfiles.yearsExperience,
      reviewNote: candidatePortalProfiles.reviewNote,
      submittedAt: candidatePortalProfiles.submittedAt,
      desiredRole: candidateSearchProfiles.desiredRole,
      city: candidateSearchProfiles.city,
      postalCode: candidateSearchProfiles.postalCode,
      country: candidateSearchProfiles.country,
      searchRadiusKm: candidateSearchProfiles.searchRadiusKm,
      hourlyRateNet: candidates.hourlyRateNet,
      availabilityDate: candidates.availabilityDate,
    })
    .from(candidates)
    .innerJoin(
      candidatePortalProfiles,
      eq(candidatePortalProfiles.candidateId, candidates.id)
    )
    .leftJoin(
      candidateSearchProfiles,
      eq(candidateSearchProfiles.candidateId, candidates.id)
    )
    .where(eq(candidates.id, candidateId))
    .limit(1);

  if (!row) return null;

  const terms = await db
    .select({ kind: candidateTerms.kind, term: candidateTerms.term })
    .from(candidateTerms)
    .where(eq(candidateTerms.candidateId, candidateId));

  const events = await db
    .select()
    .from(candidateProfileReviewEvents)
    .where(eq(candidateProfileReviewEvents.candidateId, candidateId))
    .orderBy(desc(candidateProfileReviewEvents.createdAt));

  return {
    candidateId: row.candidateId,
    firstName: row.firstName,
    lastName: row.lastName,
    email: row.email,
    status: row.status,
    summary: row.summary,
    yearsExperience: row.yearsExperience,
    reviewNote: row.reviewNote,
    submittedAt: row.submittedAt?.toISOString() ?? null,
    desiredRole: row.desiredRole,
    city: row.city,
    postalCode: row.postalCode,
    country: row.country,
    searchRadiusKm: row.searchRadiusKm,
    hourlyRateNet: num(row.hourlyRateNet),
    availabilityDate: toDateOnly(row.availabilityDate),
    skills: terms.filter((t) => t.kind === "skill").map((t) => t.term),
    keywords: terms.filter((t) => t.kind === "keyword").map((t) => t.term),
    qualifications: terms.filter((t) => t.kind === "qualification").map((t) => t.term),
    events: events.map((e) => ({
      id: e.id,
      candidateId: e.candidateId,
      actorProfileId: e.actorProfileId,
      actorCandidateAccountId: e.actorCandidateAccountId,
      fromStatus: e.fromStatus,
      toStatus: e.toStatus,
      note: e.note,
      createdAt: e.createdAt.toISOString(),
    })),
  };
}

export async function transitionPortalReview(
  staff: StaffUser,
  candidateId: string,
  toStatus: PortalProfileStatus,
  note?: string
) {
  assertStaffActor(staff);
  if (!candidateId.trim()) throw new Error("Ungültige Kandidaten-ID.");
  if (isDemoMode()) {
    const current = getDemoPortalProfile(candidateId);
    if (!current) throw new Error("Profil nicht gefunden.");
    if (!isStaffTransitionAllowed(current.status, toStatus)) {
      throw new Error("Ungültiger Statusübergang.");
    }
    if ((toStatus === "changes_requested" || toStatus === "rejected") && !note?.trim()) {
      throw new Error("Begründung ist erforderlich.");
    }
    if (toStatus === "approved") {
      await assertExposePdfForApproval(staff, candidateId);
      await assignAnonymizedPublicName(candidateId);
    }
    return upsertDemoPortalProfile(
      candidateId,
      {
        status: toStatus,
        reviewNote: note?.trim() || current.reviewNote,
      },
      { profileId: staff.id },
      { from: current.status, to: toStatus, note: note?.trim() }
    );
  }

  const db = getDb();
  const [current] = await db
    .select({ status: candidatePortalProfiles.status, reviewNote: candidatePortalProfiles.reviewNote })
    .from(candidatePortalProfiles)
    .where(eq(candidatePortalProfiles.candidateId, candidateId))
    .limit(1);
  if (!current) throw new Error("Profil nicht gefunden.");
  if (!isStaffTransitionAllowed(current.status, toStatus)) {
    throw new Error("Ungültiger Statusübergang.");
  }
  if ((toStatus === "changes_requested" || toStatus === "rejected") && !note?.trim()) {
    throw new Error("Begründung ist erforderlich.");
  }
  if (toStatus === "approved") {
    await assertExposePdfForApproval(staff, candidateId);
    await assignAnonymizedPublicName(candidateId);
  }

  const reviewNote = note?.trim() || current.reviewNote;
  const eventNote = note?.trim() || null;

  /**
   * Single SQL statement: conditional status update + event insert only if the row matched.
   * Atomic on Postgres; concurrent reviews: at most one succeeds (ConflictError otherwise).
   */
  const result = await db.execute(sql`
    WITH updated AS (
      UPDATE candidate_portal_profiles
      SET
        status = ${toStatus}::portal_profile_status,
        review_note = ${reviewNote},
        updated_at = now()
      WHERE candidate_id = ${candidateId}::uuid
        AND status = ${current.status}::portal_profile_status
      RETURNING candidate_id
    )
    INSERT INTO candidate_profile_review_events (
      candidate_id,
      actor_profile_id,
      from_status,
      to_status,
      note
    )
    SELECT
      updated.candidate_id,
      ${staff.id}::uuid,
      ${current.status}::portal_profile_status,
      ${toStatus}::portal_profile_status,
      ${eventNote}
    FROM updated
    RETURNING id
  `);

  const rows = Array.isArray(result)
    ? result
    : ((result as { rows?: unknown[] }).rows ?? []);
  if (rows.length === 0) {
    throw new ConflictError();
  }

  if (toStatus === "changes_requested" || toStatus === "approved" || toStatus === "rejected") {
    await safeNotifyCandidateStatus(candidateId, toStatus, eventNote);
  }
}

export async function getCandidateReviewEvents(
  actor:
    | { type: "candidate"; user: CandidateUser }
    | { type: "staff"; user: StaffUser },
  requestedCandidateId: string
) {
  let candidateId: string;
  if (actor.type === "candidate") {
    assertCandidateOwnsResource(actor.user, requestedCandidateId);
    candidateId = actor.user.candidateId;
  } else {
    assertStaffActor(actor.user);
    candidateId = requestedCandidateId.trim();
  }
  if (!candidateId) throw new Error("Ungültige Kandidaten-ID.");

  if (isDemoMode()) return getDemoReviewEvents(candidateId);
  const db = getDb();
  const events = await db
    .select()
    .from(candidateProfileReviewEvents)
    .where(eq(candidateProfileReviewEvents.candidateId, candidateId))
    .orderBy(desc(candidateProfileReviewEvents.createdAt));
  return events.map((e) => ({
    id: e.id,
    candidateId: e.candidateId,
    actorProfileId: e.actorProfileId,
    actorCandidateAccountId: e.actorCandidateAccountId,
    fromStatus: e.fromStatus,
    toStatus: e.toStatus,
    note: e.note,
    createdAt: e.createdAt.toISOString(),
  }));
}

export type StaffCandidateCreateInput = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  desiredRole: string;
  summary: string;
  city: string;
  postalCode: string;
  country: string;
  hourlyRateNet: number | null;
  availabilityDate: string | null;
  keywords: string[];
  qualifications: string[];
};

export async function createStaffCandidate(staff: StaffUser, input: StaffCandidateCreateInput) {
  assertStaffActor(staff);
  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  const email = input.email.trim().toLowerCase();
  if (!firstName || !lastName) throw new Error("Vor- und Nachname sind erforderlich.");
  if (!email) throw new Error("E-Mail ist erforderlich.");
  const keywords = sanitizeTermList(input.keywords, "keyword");
  const qualifications = sanitizeTermList(input.qualifications, "qualification");
  const skills = keywords;
  const availabilityDate = input.availabilityDate?.trim() || null;
  if (availabilityDate && !isIsoDateOnly(availabilityDate)) {
    throw new Error("Verfügbarkeitsdatum ist ungültig.");
  }
  const city = input.city.trim() || null;
  const desiredRole = input.desiredRole.trim() || null;
  const summary = input.summary.trim() || null;
  const phone = input.phone.trim() || null;
  const postalCode = input.postalCode.trim() || null;
  const country = input.country.trim() || "Deutschland";

  if (isDemoMode()) {
    const { createDemoStaffCandidate } = await import("@/lib/demo/candidate-portal");
    return createDemoStaffCandidate({
      firstName,
      lastName,
      email,
      phone,
      desiredRole,
      summary,
      city,
      postalCode,
      country,
      hourlyRateNet: input.hourlyRateNet,
      availabilityDate,
      skills,
      keywords,
      qualifications,
    });
  }

  const db = getDb();
  const { candidatesHaveClaimColumns } = await import("@/lib/db/candidate-schema-compat");
  const hasClaimCols = await candidatesHaveClaimColumns();
  const [created] = await db
    .insert(candidates)
    .values({
      firstName,
      lastName,
      email,
      phone,
      anonymizedTitle: desiredRole,
      status: "neu_eingegangen",
      hourlyRateNet: input.hourlyRateNet != null ? String(input.hourlyRateNet) : null,
      availabilityDate,
      location: city,
      assignedRecruiterId: staff.id,
      ...(hasClaimCols
        ? {
            lastRecruiterActionAt: new Date(),
            claimedByProfileId: staff.id,
            claimedAt: new Date(),
          }
        : {}),
    })
    .returning({ id: candidates.id });

  const candidateId = created.id;
  const now = new Date();
  await db.insert(candidatePortalProfiles).values({
    candidateId,
    status: "submitted",
    summary,
    submittedAt: now,
  });
  await db.insert(candidateSearchProfiles).values({
    candidateId,
    desiredRole,
    city,
    postalCode,
    country,
    searchRadiusKm: 50,
  });
  await replaceTermsLive(candidateId, "skill", skills);
  await replaceTermsLive(candidateId, "keyword", keywords);
  await replaceTermsLive(candidateId, "qualification", qualifications);
  await db.insert(candidateProfileReviewEvents).values({
    candidateId,
    actorProfileId: staff.id,
    fromStatus: null,
    toStatus: "submitted",
    note: "Vom Recruiter angelegt",
  });
  return candidateId;
}
