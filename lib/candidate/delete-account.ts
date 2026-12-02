import "server-only";

import { and, eq, isNotNull } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  activityLogs,
  authAccount,
  authSession,
  authUser,
  authVerification,
  candidateDocuments,
  candidates,
  vacancies,
} from "@/lib/db/schema";
import type { CandidateUser } from "@/lib/auth";
import { assertCandidateActor } from "@/lib/auth/actor-binding";
import { isDemoMode } from "@/lib/demo/mode";
import { deleteDemoCandidateAccount } from "@/lib/demo/candidate-portal";
import { clearDemoOriginalDocuments } from "@/lib/candidate/cv-upload";
import { getPrivateDocumentStorage } from "@/lib/storage/private-documents";

export async function deleteRegisteredCandidateAccount(candidate: CandidateUser) {
  assertCandidateActor(candidate);

  if (isDemoMode()) {
    clearDemoOriginalDocuments(candidate.candidateId);
    deleteDemoCandidateAccount(candidate.accountId, candidate.candidateId);
    return;
  }

  const db = getDb();
  const storage = getPrivateDocumentStorage();

  const docs = await db
    .select({ storagePath: candidateDocuments.storagePath })
    .from(candidateDocuments)
    .where(eq(candidateDocuments.candidateId, candidate.candidateId));

  await Promise.all(
    docs.map((doc) => storage.delete(doc.storagePath).catch(() => undefined))
  );

  await db
    .delete(candidateDocuments)
    .where(
      and(
        eq(candidateDocuments.candidateId, candidate.candidateId),
        isNotNull(candidateDocuments.parentDocumentId)
      )
    );
  await db
    .delete(candidateDocuments)
    .where(eq(candidateDocuments.candidateId, candidate.candidateId));

  await db
    .update(vacancies)
    .set({ filledCandidateId: null, updatedAt: new Date() })
    .where(eq(vacancies.filledCandidateId, candidate.candidateId));

  await db
    .delete(activityLogs)
    .where(
      and(eq(activityLogs.entityType, "candidate"), eq(activityLogs.entityId, candidate.candidateId))
    );

  await db.delete(candidates).where(eq(candidates.id, candidate.candidateId));

  await db.delete(authSession).where(eq(authSession.userId, candidate.accountId));
  await db.delete(authAccount).where(eq(authAccount.userId, candidate.accountId));
  await db.delete(authUser).where(eq(authUser.id, candidate.accountId));

  if (candidate.email) {
    await db
      .delete(authVerification)
      .where(eq(authVerification.identifier, candidate.email.toLowerCase()));
  }
}
