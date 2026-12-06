import "server-only";

import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";
import { hashPassword } from "better-auth/crypto";
import { getAuth, syncAuthUserRole } from "@/lib/auth/auth";
import { runAsInternalInvite } from "@/lib/auth/invite-context";
import { isInternalRole, type InternalRole } from "@/lib/auth/roles";
import { getDb } from "@/lib/db";
import { authAccount, authUser, profiles } from "@/lib/db/schema";

export async function ensureStaffCredential(input: {
  email: string;
  password: string;
  name: string;
  role: InternalRole;
}): Promise<{ id: string; created: boolean }> {
  const email = input.email.trim().toLowerCase();
  const name = input.name.trim();
  const password = input.password;
  if (!email || !name) throw new Error("Name und E-Mail sind erforderlich.");
  if (!isInternalRole(input.role)) throw new Error("Ungültige Rolle.");
  if (password.length < 8) throw new Error("Passwort muss mind. 8 Zeichen haben.");

  const db = getDb();
  let [profile] = await db
    .select({ id: profiles.id })
    .from(profiles)
    .where(eq(profiles.email, email))
    .limit(1);

  let created = false;
  if (!profile) {
    const [auth] = await db
      .select({ id: authUser.id })
      .from(authUser)
      .where(eq(authUser.email, email))
      .limit(1);
    if (auth) {
      await db.insert(profiles).values({
        id: auth.id,
        fullName: name,
        email,
        role: input.role,
      });
      profile = { id: auth.id };
    }
  }

  if (!profile) {
    await runAsInternalInvite(async () => {
      await getAuth().api.signUpEmail({
        body: { email, password, name },
      });
    });
    const [createdProfile] = await db
      .select({ id: profiles.id })
      .from(profiles)
      .where(eq(profiles.email, email))
      .limit(1);
    if (!createdProfile) throw new Error("Profil nach Signup nicht gefunden.");
    profile = createdProfile;
    created = true;
  }

  await db
    .update(profiles)
    .set({ role: input.role, fullName: name, updatedAt: new Date() })
    .where(eq(profiles.id, profile.id));
  await syncAuthUserRole(profile.id, input.role);
  await db
    .update(authUser)
    .set({ name, email: email, emailVerified: true, role: input.role, updatedAt: new Date() })
    .where(eq(authUser.id, profile.id));

  const hashed = await hashPassword(password);
  const [credential] = await db
    .select({ id: authAccount.id })
    .from(authAccount)
    .where(and(eq(authAccount.userId, profile.id), eq(authAccount.providerId, "credential")))
    .limit(1);
  if (credential) {
    await db
      .update(authAccount)
      .set({ password: hashed, updatedAt: new Date() })
      .where(eq(authAccount.id, credential.id));
  } else {
    await db.insert(authAccount).values({
      id: crypto.randomUUID(),
      accountId: profile.id,
      providerId: "credential",
      userId: profile.id,
      password: hashed,
    });
  }

  return { id: profile.id, created };
}
