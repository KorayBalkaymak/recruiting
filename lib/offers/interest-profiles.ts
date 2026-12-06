import "server-only";

import { eq, inArray, or, sql } from "drizzle-orm";
import { toProfile } from "@/lib/candidate-profile";
import { getDemoPortalProfile } from "@/lib/demo/candidate-portal";
import { isDemoMode } from "@/lib/demo/mode";
import { getDemoStore } from "@/lib/demo/store";
import { getDb } from "@/lib/db";
import { num } from "@/lib/db/crm";
import {
  candidateExperiences,
  candidatePortalProfiles,
  candidateSearchProfiles,
  candidateTerms,
  candidates,
} from "@/lib/db/schema";
import { publicDisplayName } from "@/lib/marketplace/public-profiles";
import type { OfferInterestProfile, OfferInterestWorkItem } from "@/lib/offers/offer-email-types";

export type { OfferInterestProfile, OfferInterestWorkItem };

function unique(values: Array<string | null | undefined>) {
  return [...new Set(values.filter((value): value is string => Boolean(value && value.trim())))];
}

function uniqueList(values: string[]) {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const value of values) {
    const trimmed = value.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    list.push(trimmed);
  }
  return list;
}

function rateFrom(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function extractPublicNames(text: string) {
  return unique([...text.matchAll(/\bCMS-[A-Z0-9]{3,8}\b/gi)].map((match) => match[0].toUpperCase()));
}

export function extractPublicTokens(text: string) {
  return unique([...text.matchAll(/\bCMS-([A-Z0-9]{3,8})\b/gi)].map((match) => match[1].toUpperCase()));
}

function workFromUnknown(raw: unknown): OfferInterestWorkItem[] {
  const profile = toProfile(raw);
  return (profile.work_history ?? []).map((item) => ({
    role: item.role ?? "",
    period: item.period ?? "",
    description: item.description ?? "",
  }));
}

export async function resolveInterestCandidateIds(input: {
  submissionIds: string[];
  filledCandidateId: string | null;
  emailCandidateId: string | null;
  searchText: string;
}): Promise<string[]> {
  const ids = unique([...input.submissionIds, input.filledCandidateId, input.emailCandidateId]);
  const names = extractPublicNames(input.searchText);
  const tokens = extractPublicTokens(input.searchText);
  if (ids.length > 0 && names.length === 0) return ids;

  if (isDemoMode()) {
    const extra = getDemoStore().candidates.filter((row) => {
      const id = String(row.id);
      const display = publicDisplayName(id, row.anonymized_profile).toUpperCase();
      return names.includes(display) || tokens.includes(id.replace(/-/g, "").slice(0, 4).toUpperCase());
    });
    return unique([...ids, ...extra.map((row) => String(row.id))]);
  }

  if (names.length === 0 && tokens.length === 0) return ids;

  const db = getDb();
  const filters = [
    ...names.map((name) => sql`upper(coalesce(${candidates.anonymizedProfile}->>'publicName', '')) = ${name}`),
    ...tokens.map(
      (token) => sql`upper(substr(replace(${candidates.id}::text, '-', ''), 1, 4)) = ${token}`
    ),
  ];
  const found = await db
    .select({ id: candidates.id })
    .from(candidates)
    .where(or(...filters));
  return unique([...ids, ...found.map((row) => row.id)]);
}

export async function hydrateInterestProfiles(
  ids: string[],
  linkedId: string | null
): Promise<OfferInterestProfile[]> {
  const uniqueIds = unique(ids);
  if (uniqueIds.length === 0) return [];
  const rows = isDemoMode() ? hydrateDemo(uniqueIds) : await hydrateLive(uniqueIds);
  const subject = linkedId && rows.some((row) => row.id === linkedId) ? linkedId : rows.length === 1 ? rows[0].id : null;
  return rows
    .sort((left, right) => Number(right.id === subject) - Number(left.id === subject))
    .map((row) => ({ ...row, linkedToOffer: row.id === subject }));
}

function hydrateDemo(ids: string[]): OfferInterestProfile[] {
  const store = getDemoStore();
  return ids.flatMap((id) => {
    const row = store.candidates.find((item) => String(item.id) === id);
    if (!row) return [];
    const portal = getDemoPortalProfile(id);
    const profile = toProfile(row.anonymized_profile);
    return [
      {
        id,
        publicName: publicDisplayName(id, row.anonymized_profile),
        firstName: String(row.first_name ?? ""),
        lastName: String(row.last_name ?? ""),
        email: (row.email as string | null) ?? null,
        phone: (row.phone as string | null) ?? null,
        title: (row.anonymized_title as string | null) ?? portal?.desiredRole ?? null,
        desiredRole: portal?.desiredRole ?? (row.anonymized_title as string | null) ?? null,
        location: (row.location as string | null) ?? portal?.city ?? null,
        city: portal?.city ?? (row.location as string | null) ?? null,
        postalCode: portal?.postalCode ?? null,
        country: portal?.country ?? null,
        hourlyRateNet: portal?.hourlyRateNet ?? rateFrom(row.hourly_rate_net),
        desiredSalaryMin: rateFrom(row.desired_salary_min),
        desiredSalaryMax: rateFrom(row.desired_salary_max),
        availabilityDate: portal?.availabilityDate ?? ((row.availability_date as string | null) ?? null),
        yearsExperience: portal?.yearsExperience ?? null,
        summary: portal?.summary ?? (profile.summary || null),
        skills: uniqueList([...(portal?.skills ?? []), ...profile.skills]),
        keywords: portal?.keywords ?? [],
        qualifications: uniqueList([...(portal?.qualifications ?? []), ...profile.qualifications]),
        industryExperience: profile.industry_experience,
        certificates: profile.certificates,
        workHistory: workFromUnknown(row.anonymized_profile),
        linkedToOffer: false,
      },
    ];
  });
}

async function hydrateLive(ids: string[]): Promise<OfferInterestProfile[]> {
  const db = getDb();
  const rows = await db
    .select({
      id: candidates.id,
      firstName: candidates.firstName,
      lastName: candidates.lastName,
      email: candidates.email,
      phone: candidates.phone,
      title: candidates.anonymizedTitle,
      location: candidates.location,
      hourlyRateNet: candidates.hourlyRateNet,
      desiredSalaryMin: candidates.desiredSalaryMin,
      desiredSalaryMax: candidates.desiredSalaryMax,
      availabilityDate: candidates.availabilityDate,
      anonymizedProfile: candidates.anonymizedProfile,
      portalSummary: candidatePortalProfiles.summary,
      yearsExperience: candidatePortalProfiles.yearsExperience,
      desiredRole: candidateSearchProfiles.desiredRole,
      city: candidateSearchProfiles.city,
      postalCode: candidateSearchProfiles.postalCode,
      country: candidateSearchProfiles.country,
    })
    .from(candidates)
    .leftJoin(candidatePortalProfiles, eq(candidatePortalProfiles.candidateId, candidates.id))
    .leftJoin(candidateSearchProfiles, eq(candidateSearchProfiles.candidateId, candidates.id))
    .where(inArray(candidates.id, ids));

  const terms = await db
    .select({
      candidateId: candidateTerms.candidateId,
      kind: candidateTerms.kind,
      term: candidateTerms.term,
    })
    .from(candidateTerms)
    .where(inArray(candidateTerms.candidateId, ids));

  const experiences = await db
    .select({
      candidateId: candidateExperiences.candidateId,
      role: candidateExperiences.role,
      period: candidateExperiences.period,
      description: candidateExperiences.description,
      sortOrder: candidateExperiences.sortOrder,
    })
    .from(candidateExperiences)
    .where(inArray(candidateExperiences.candidateId, ids));

  return rows.map((row) => {
    const profile = toProfile(row.anonymizedProfile);
    const candidateTermsFor = terms.filter((item) => item.candidateId === row.id);
    const history = [
      ...experiences
        .filter((item) => item.candidateId === row.id)
        .sort((left, right) => left.sortOrder - right.sortOrder)
        .map((item) => ({
          role: item.role,
          period: item.period ?? "",
          description: item.description ?? "",
        })),
      ...workFromUnknown(row.anonymizedProfile),
    ];
    const seenHistory = new Set<string>();
    const workHistory = history.filter((item) => {
      const key = `${item.role}|${item.period}|${item.description}`.toLowerCase();
      if (seenHistory.has(key)) return false;
      seenHistory.add(key);
      return Boolean(item.role || item.description);
    });
    return {
      id: row.id,
      publicName: publicDisplayName(row.id, row.anonymizedProfile),
      firstName: row.firstName,
      lastName: row.lastName,
      email: row.email,
      phone: row.phone,
      title: row.title ?? row.desiredRole,
      desiredRole: row.desiredRole ?? row.title,
      location: row.city ?? row.location,
      city: row.city,
      postalCode: row.postalCode,
      country: row.country,
      hourlyRateNet: num(row.hourlyRateNet),
      desiredSalaryMin: num(row.desiredSalaryMin),
      desiredSalaryMax: num(row.desiredSalaryMax),
      availabilityDate: row.availabilityDate,
      yearsExperience: row.yearsExperience,
      summary: row.portalSummary || profile.summary || null,
      skills: uniqueList([
        ...candidateTermsFor.filter((item) => item.kind === "skill").map((item) => item.term),
        ...profile.skills,
      ]),
      keywords: uniqueList(candidateTermsFor.filter((item) => item.kind === "keyword").map((item) => item.term)),
      qualifications: uniqueList([
        ...candidateTermsFor.filter((item) => item.kind === "qualification").map((item) => item.term),
        ...profile.qualifications,
      ]),
      industryExperience: profile.industry_experience,
      certificates: profile.certificates,
      workHistory,
      linkedToOffer: false,
    };
  });
}
