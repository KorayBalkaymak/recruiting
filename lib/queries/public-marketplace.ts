import "server-only";

import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  candidateDocuments,
  candidatePortalProfiles,
  candidateSearchProfiles,
  candidates,
} from "@/lib/db/schema";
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
      desiredRole: asText(row.anonymized_title),
      city: asText(row.location),
      country: "Deutschland",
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
        country: candidateSearchProfiles.country,
        location: candidates.location,
        desiredRole: candidateSearchProfiles.desiredRole,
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

    const all: PublicMarketplaceProfile[] = rows.map((row) => ({
      id: row.candidateId,
      displayName: publicDisplayName(row.candidateId, row.anonymizedProfile),
      desiredRole: row.anonymizedTitle || row.desiredRole,
      city: row.city || row.location,
      country: row.country,
      hasExpose: true,
    }));

    return {
      profiles: applyFilter(all, filter),
      roles: uniqueDesiredRoles(all),
    };
  } catch {
    return { profiles: [], roles: [] };
  }
}
