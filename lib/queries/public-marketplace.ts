import "server-only";

import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  candidateDocuments,
  candidatePortalProfiles,
  candidateSearchProfiles,
  candidateTerms,
  candidates,
} from "@/lib/db/schema";
import { num } from "@/lib/db/crm";
import { isDemoMode } from "@/lib/demo/mode";
import { demoHasOriginalDocument } from "@/lib/candidate/cv-upload";
import { getDemoPortalProfile } from "@/lib/demo/candidate-portal";
import { getDemoStore } from "@/lib/demo/store";
import {
  matchesPublicMarketplaceFilter,
  publicDisplayName,
  uniqueDesiredRoles,
  type PublicMarketplaceFilter,
  type PublicMarketplaceProfile,
} from "@/lib/marketplace/public-profiles";

function applyFilter(profiles: PublicMarketplaceProfile[], filter: PublicMarketplaceFilter) {
  return profiles.filter((profile) => matchesPublicMarketplaceFilter(profile, filter));
}

function asText(value: unknown) {
  return typeof value === "string" && value.trim() ? value : null;
}

function demoMarketplace(): PublicMarketplaceProfile[] {
  const profiles: PublicMarketplaceProfile[] = [];
  for (const row of getDemoStore().candidates) {
    const id = asText(row.id);
    if (!id) continue;
    const portal = getDemoPortalProfile(id);
    if (portal?.status !== "approved") continue;
    if (!demoHasOriginalDocument(id, "expose")) continue;
    profiles.push({
      id,
      displayName: publicDisplayName(id, row.anonymized_profile),
      desiredRole: asText(portal.desiredRole) || asText(row.anonymized_title),
      city: asText(portal.city) || asText(row.location),
      postalCode: asText(portal.postalCode),
      country: asText(portal.country) || "Deutschland",
      hourlyRateNet: portal.hourlyRateNet,
      availabilityDate: asText(portal.availabilityDate),
      skills: portal.skills,
      keywords: portal.keywords,
      qualifications: portal.qualifications,
      hasExpose: true,
    });
  }
  return profiles;
}

export async function getPublicMarketplaceProfile(
  candidateId: string
): Promise<PublicMarketplaceProfile | null> {
  const id = candidateId.trim();
  if (!id) return null;
  const { profiles } = await listPublicMarketplace({});
  return profiles.find((profile) => profile.id === id) ?? null;
}

export async function listPublicMarketplace(filter: PublicMarketplaceFilter = {}): Promise<{
  profiles: PublicMarketplaceProfile[];
  roles: string[];
}> {
  if (isDemoMode()) {
    const profiles = applyFilter(demoMarketplace(), filter);
    return { profiles, roles: uniqueDesiredRoles(profiles) };
  }

  try {
    const db = getDb();
    const rows = await db
      .select({
        candidateId: candidates.id,
        anonymizedTitle: candidates.anonymizedTitle,
        anonymizedProfile: candidates.anonymizedProfile,
        city: candidateSearchProfiles.city,
        postalCode: candidateSearchProfiles.postalCode,
        country: candidateSearchProfiles.country,
        location: candidates.location,
        desiredRole: candidateSearchProfiles.desiredRole,
        hourlyRateNet: candidates.hourlyRateNet,
        availabilityDate: candidates.availabilityDate,
      })
      .from(candidatePortalProfiles)
      .innerJoin(candidates, eq(candidates.id, candidatePortalProfiles.candidateId))
      .innerJoin(
        candidateDocuments,
        and(
          eq(candidateDocuments.candidateId, candidates.id),
          eq(candidateDocuments.kind, "expose"),
          eq(candidateDocuments.sensitivity, "original")
        )
      )
      .leftJoin(
        candidateSearchProfiles,
        eq(candidateSearchProfiles.candidateId, candidates.id)
      )
      .where(eq(candidatePortalProfiles.status, "approved"))
      .orderBy(desc(candidatePortalProfiles.updatedAt))
      .limit(100);

    const ids = rows.map((row) => row.candidateId);
    const termRows =
      ids.length === 0
        ? []
        : await db
            .select({
              candidateId: candidateTerms.candidateId,
              kind: candidateTerms.kind,
              term: candidateTerms.term,
            })
            .from(candidateTerms)
            .where(inArray(candidateTerms.candidateId, ids));

    const termsById = new Map<string, { skills: string[]; keywords: string[]; qualifications: string[] }>();
    for (const row of termRows) {
      const bucket = termsById.get(row.candidateId) ?? {
        skills: [],
        keywords: [],
        qualifications: [],
      };
      if (row.kind === "skill") bucket.skills.push(row.term);
      if (row.kind === "keyword") bucket.keywords.push(row.term);
      if (row.kind === "qualification") bucket.qualifications.push(row.term);
      termsById.set(row.candidateId, bucket);
    }

    const all: PublicMarketplaceProfile[] = rows.map((row) => {
      const terms = termsById.get(row.candidateId);
      return {
        id: row.candidateId,
        displayName: publicDisplayName(row.candidateId, row.anonymizedProfile),
        desiredRole: row.anonymizedTitle || row.desiredRole,
        city: row.city || row.location,
        postalCode: row.postalCode,
        country: row.country,
        hourlyRateNet: num(row.hourlyRateNet),
        availabilityDate: row.availabilityDate,
        skills: terms?.skills ?? [],
        keywords: terms?.keywords ?? [],
        qualifications: terms?.qualifications ?? [],
        hasExpose: true,
      };
    });

    return {
      profiles: applyFilter(all, filter),
      roles: uniqueDesiredRoles(all),
    };
  } catch {
    return { profiles: [], roles: [] };
  }
}
