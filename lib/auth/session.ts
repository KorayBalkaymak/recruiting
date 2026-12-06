import "server-only";

import { headers } from "next/headers";
import { eq, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { getDb } from "@/lib/db";
import { candidateAccounts, candidates, profiles } from "@/lib/db/schema";
import {
  DEMO_CANDIDATE_COOKIE,
  DEMO_COOKIE,
  isDemoMode,
} from "@/lib/demo/mode";
import { verifyDemoCandidateSessionToken } from "@/lib/demo/candidate-session";
import { verifyDemoStaffSessionToken } from "@/lib/demo/staff-session";
import { findDemoCandidateByAccountId } from "@/lib/demo/candidate-accounts";
import { findDemoUserById } from "@/lib/demo/store";
import { getAuth, syncAuthUserRole } from "./auth";
import { ensureCandidatePortalRows } from "./ensure-candidate-portal";
import {
  CANDIDATE_ROLE,
  isCandidateRole,
  isInternalRole,
  type CandidateUser,
  type StaffUser,
} from "./roles";

async function loadStaffProfile(userId: string): Promise<StaffUser | null> {
  const [profile] = await getDb()
    .select({
      id: profiles.id,
      email: profiles.email,
      fullName: profiles.fullName,
      role: profiles.role,
    })
    .from(profiles)
    .where(eq(profiles.id, userId))
    .limit(1);

  if (!profile || !isInternalRole(profile.role)) return null;
  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.fullName,
    role: profile.role,
  };
}

export async function getSessionStaff(): Promise<StaffUser | null> {
  if (isDemoMode()) {
    const token = cookies().get(DEMO_COOKIE)?.value;
    const payload = await verifyDemoStaffSessionToken(token);
    if (!payload) return null;
    const demo = findDemoUserById(payload.userId);
    if (!demo || !isInternalRole(demo.role)) return null;
    return {
      id: demo.id,
      email: demo.email,
      fullName: demo.full_name,
      role: demo.role,
    };
  }

  const session = await getAuth().api.getSession({
    headers: headers(),
  });
  if (!session?.user) return null;
  const staff = await loadStaffProfile(session.user.id);
  if (staff && session.user.role !== staff.role) {
    await syncAuthUserRole(staff.id, staff.role).catch(() => undefined);
  }
  return staff;
}

export type CandidatePortalAccess =
  | { status: "ok"; user: CandidateUser }
  | { status: "unverified" }
  | { status: "incomplete" }
  | { status: "none" };

export async function resolveCandidatePortalAccess(): Promise<CandidatePortalAccess> {
  if (isDemoMode()) {
    const token = cookies().get(DEMO_CANDIDATE_COOKIE)?.value;
    const payload = await verifyDemoCandidateSessionToken(token);
    if (!payload) return { status: "none" };
    const demo = findDemoCandidateByAccountId(payload.accountId);
    if (!demo) return { status: "none" };
    return {
      status: "ok",
      user: {
        accountId: demo.accountId,
        candidateId: demo.candidateId,
        email: demo.email,
        fullName: demo.fullName,
        role: CANDIDATE_ROLE,
      },
    };
  }

  const session = await getAuth().api.getSession({
    headers: headers(),
  });
  if (!session?.user) return { status: "none" };
  if (await loadStaffProfile(session.user.id)) return { status: "none" };
  if (!isCandidateRole(session.user.role)) return { status: "none" };
  if (session.user.emailVerified !== true) return { status: "unverified" };

  const [row] = await getDb()
    .select({
      accountId: candidateAccounts.id,
      candidateId: candidateAccounts.candidateId,
      email: candidates.email,
      firstName: candidates.firstName,
      lastName: candidates.lastName,
    })
    .from(candidateAccounts)
    .innerJoin(candidates, eq(candidates.id, candidateAccounts.candidateId))
    .where(sql`${candidateAccounts.id}::text = ${session.user.id}`)
    .limit(1);

  if (!row) {
    try {
      await ensureCandidatePortalRows({
        id: session.user.id,
        name: session.user.name ?? session.user.email,
        email: session.user.email,
      });
    } catch (error) {
      const { summarizeDbError } = await import("@/lib/db/database-url");
      console.error(`[auth] ensure candidate portal rows failed ${summarizeDbError(error)}`);
      return { status: "incomplete" };
    }

    const [repaired] = await getDb()
      .select({
        accountId: candidateAccounts.id,
        candidateId: candidateAccounts.candidateId,
        email: candidates.email,
        firstName: candidates.firstName,
        lastName: candidates.lastName,
      })
      .from(candidateAccounts)
      .innerJoin(candidates, eq(candidates.id, candidateAccounts.candidateId))
      .where(sql`${candidateAccounts.id}::text = ${session.user.id}`)
      .limit(1);

    if (!repaired) return { status: "incomplete" };
    return {
      status: "ok",
      user: {
        accountId: repaired.accountId,
        candidateId: repaired.candidateId,
        email: repaired.email ?? session.user.email,
        fullName: `${repaired.firstName} ${repaired.lastName}`.trim(),
        role: CANDIDATE_ROLE,
      },
    };
  }

  return {
    status: "ok",
    user: {
      accountId: row.accountId,
      candidateId: row.candidateId,
      email: row.email ?? session.user.email,
      fullName: `${row.firstName} ${row.lastName}`.trim(),
      role: CANDIDATE_ROLE,
    },
  };
}

export async function getSessionCandidate(): Promise<CandidateUser | null> {
  const access = await resolveCandidatePortalAccess();
  return access.status === "ok" ? access.user : null;
}
