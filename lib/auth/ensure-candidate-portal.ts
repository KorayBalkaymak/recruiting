import { eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import {
  buildCandidateProvisionPlan,
  isUuidString,
  planCandidatePortalRepair,
  type ProvisionCandidateUser,
} from "./provision-candidate";

export async function ensureCandidatePortalRows(user: ProvisionCandidateUser): Promise<string> {
  if (!isUuidString(user.id)) {
    throw new Error("Kandidatenkonto kann nicht angelegt werden (ungültige Benutzer-ID).");
  }

  const db = getDb();
  const email = user.email.trim().toLowerCase();

  const [account] = await db
    .select({
      id: schema.candidateAccounts.id,
      candidateId: schema.candidateAccounts.candidateId,
    })
    .from(schema.candidateAccounts)
    .where(sql`${schema.candidateAccounts.id}::text = ${user.id}`)
    .limit(1);

  const [emailCandidate] = await db
    .select({
      id: schema.candidates.id,
      accountId: schema.candidateAccounts.id,
    })
    .from(schema.candidates)
    .leftJoin(
      schema.candidateAccounts,
      eq(schema.candidateAccounts.candidateId, schema.candidates.id)
    )
    .where(sql`lower(${schema.candidates.email}::text) = ${email}`)
    .limit(1);

  const plan = planCandidatePortalRepair({
    accountId: user.id,
    existingAccountCandidateId: account?.candidateId ?? null,
    emailCandidate: emailCandidate
      ? { id: emailCandidate.id, hasAccount: Boolean(emailCandidate.accountId) }
      : null,
  });

  if (plan.action === "create-new") {
    const provision = buildCandidateProvisionPlan(user, plan.candidateId);
    await db.insert(schema.candidates).values({
      id: provision.candidateId,
      firstName: provision.firstName,
      lastName: provision.lastName,
      email: provision.email,
      status: "neu_eingegangen",
    });
  }

  if (plan.action !== "noop") {
    await db
      .insert(schema.candidateAccounts)
      .values({
        id: user.id,
        candidateId: plan.candidateId,
      })
      .onConflictDoNothing();
  }

  await db
    .insert(schema.candidateSearchProfiles)
    .values({
      candidateId: plan.candidateId,
      country: "Deutschland",
    })
    .onConflictDoNothing();

  await db
    .insert(schema.candidatePortalProfiles)
    .values({
      candidateId: plan.candidateId,
      status: "draft",
    })
    .onConflictDoNothing();

  return plan.candidateId;
}
