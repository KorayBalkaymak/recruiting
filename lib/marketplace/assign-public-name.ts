import "server-only";

import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { candidates } from "@/lib/db/schema";
import { isDemoMode } from "@/lib/demo/mode";
import { getDemoStore } from "@/lib/demo/store";
import {
  createAnonymizedPublicName,
  readStoredPublicName,
} from "@/lib/marketplace/public-profiles";

export async function assignAnonymizedPublicName(candidateId: string) {
  const generated = createAnonymizedPublicName(candidateId);

  if (isDemoMode()) {
    const row = getDemoStore().candidates.find((candidate) => candidate.id === candidateId) as
      | { anonymized_profile?: Record<string, unknown> }
      | undefined;
    if (!row) return generated;
    const profile = { ...(row.anonymized_profile ?? {}) };
    const stored = readStoredPublicName(profile) ?? generated;
    profile.publicName = stored;
    row.anonymized_profile = profile;
    return stored;
  }

  const db = getDb();
  const [current] = await db
    .select({ anonymizedProfile: candidates.anonymizedProfile })
    .from(candidates)
    .where(eq(candidates.id, candidateId))
    .limit(1);
  const profile = { ...(current?.anonymizedProfile ?? {}) };
  const stored = readStoredPublicName(profile) ?? generated;
  profile.publicName = stored;
  await db
    .update(candidates)
    .set({ anonymizedProfile: profile, updatedAt: new Date() })
    .where(eq(candidates.id, candidateId));
  return stored;
}
