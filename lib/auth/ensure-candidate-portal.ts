import { eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { summarizeDbError } from "@/lib/db/database-url";
import * as schema from "@/lib/db/schema";
import {
  buildCandidateProvisionPlan,
  isUuidString,
  planCandidatePortalRepair,
  type ProvisionCandidateUser,
} from "./provision-candidate";

async function trySql(label: string, run: () => Promise<unknown>) {
  try {
    await run();
  } catch (error) {
    console.error(`[auth] ${label} ${summarizeDbError(error)}`);
  }
}

async function clearExclusiveIdConflicts(userId: string) {
  const db = getDb();
  await trySql("clear recruiter assignment", () =>
    db.execute(sql`
      update candidates
      set assigned_recruiter_id = null
      where assigned_recruiter_id::text = ${userId}
    `)
  );
  await trySql("clear claimed-by", () =>
    db.execute(sql`
      update candidates
      set claimed_by_profile_id = null
      where claimed_by_profile_id::text = ${userId}
    `)
  );
  await trySql("clear vacancy recruiter", () =>
    db.execute(sql`
      update vacancies
      set assigned_recruiter_id = null
      where assigned_recruiter_id::text = ${userId}
    `)
  );
  await trySql("clear company kam", () =>
    db.execute(sql`
      update companies
      set assigned_kam_id = null
      where assigned_kam_id::text = ${userId}
    `)
  );
  await trySql("delete overlapping profile", () =>
    db.execute(sql`delete from profiles where id::text = ${userId}`)
  );
  await trySql("delete overlapping employer account", () =>
    db.execute(sql`delete from employer_accounts where id::text = ${userId}`)
  );
}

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
    try {
      await db.execute(sql`
        insert into candidates (id, first_name, last_name, email, status)
        values (
          ${provision.candidateId}::uuid,
          ${provision.firstName},
          ${provision.lastName},
          ${provision.email},
          'neu_eingegangen'
        )
        on conflict (id) do nothing
      `);
    } catch (error) {
      console.error(`[auth] insert candidate failed ${summarizeDbError(error)}`);
      throw error;
    }
  }

  if (plan.action !== "noop") {
    await clearExclusiveIdConflicts(user.id);
    try {
      await db.execute(sql`
        insert into candidate_accounts (id, candidate_id)
        values (${user.id}::uuid, ${plan.candidateId}::uuid)
        on conflict (id) do nothing
      `);
    } catch (error) {
      const summary = summarizeDbError(error);
      console.error(`[auth] insert candidate_accounts failed ${summary}`);
      if (/already used by an internal profile/i.test(summary)) {
        await clearExclusiveIdConflicts(user.id);
        await db.execute(sql`
          insert into candidate_accounts (id, candidate_id)
          values (${user.id}::uuid, ${plan.candidateId}::uuid)
          on conflict (id) do nothing
        `);
      } else {
        throw error;
      }
    }
  }

  await trySql("insert search profile", () =>
    db.execute(sql`
      insert into candidate_search_profiles (candidate_id, country)
      values (${plan.candidateId}::uuid, 'Deutschland')
      on conflict (candidate_id) do nothing
    `)
  );
  await trySql("insert portal profile", () =>
    db.execute(sql`
      insert into candidate_portal_profiles (candidate_id, status)
      values (${plan.candidateId}::uuid, 'draft')
      on conflict (candidate_id) do nothing
    `)
  );

  return plan.candidateId;
}
