import { getSessionStaff, resolveCandidatePortalAccess } from "./session";
import { isNextRuntimeControlError } from "./next-runtime-error";
import type { CandidateUser, StaffUser } from "./roles";

/** Login/register pages must still render if live auth env is incomplete. */
export async function peekStaffSession(): Promise<StaffUser | null> {
  try {
    return await getSessionStaff();
  } catch (error) {
    if (isNextRuntimeControlError(error)) throw error;
    return null;
  }
}

export async function peekCandidateSession(): Promise<CandidateUser | null> {
  try {
    const access = await resolveCandidatePortalAccess();
    return access.status === "ok" ? access.user : null;
  } catch (error) {
    if (isNextRuntimeControlError(error)) throw error;
    return null;
  }
}

export async function peekCandidateNeedsVerification(): Promise<boolean> {
  try {
    const access = await resolveCandidatePortalAccess();
    return access.status === "unverified";
  } catch (error) {
    if (isNextRuntimeControlError(error)) throw error;
    return false;
  }
}
