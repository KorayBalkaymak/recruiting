"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAuth, summarizeAuthError, toSafeAuthMessage } from "@/lib/auth";
import { STAFF_HOME } from "@/lib/auth/route-policy";
import { isDemoMode } from "@/lib/demo/mode";
import { RATE_LIMITS, enforceRateLimit, rateLimitKey } from "@/lib/security/rate-limit";
import { getRequestClientIp } from "@/lib/security/request-ip";

export async function loginAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    redirect(`/login?error=${encodeURIComponent("E-Mail und Passwort sind erforderlich.")}`);
  }

  const limit = await enforceRateLimit(
    rateLimitKey({ action: "staff_login", ip: getRequestClientIp(), email }),
    RATE_LIMITS.login
  );
  if (!limit.ok) {
    redirect(
      `/login?error=${encodeURIComponent(
        `Zu viele Anmeldeversuche. Bitte in ${limit.retryAfterSeconds}s erneut versuchen.`
      )}`
    );
  }

  if (isDemoMode()) {
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      redirect(`/login?error=${encodeURIComponent("Ungültige Anmeldedaten")}`);
    }
    redirect(STAFF_HOME);
  }

  try {
    const { diagnoseConfiguredDatabaseUrl, formatDatabaseUrlDiagnosis } = await import(
      "@/lib/db/database-url"
    );
    console.info(
      `[auth] staff login db ${formatDatabaseUrlDiagnosis(diagnoseConfiguredDatabaseUrl())} vercel=${process.env.VERCEL ?? "0"} env=${process.env.VERCEL_ENV ?? "n/a"}`
    );
    const auth = getAuth();
    const requestHeaders = headers();
    try {
      await auth.api.signOut({ headers: requestHeaders });
    } catch {
      // No existing session is fine.
    }
    await auth.api.signInEmail({
      body: { email: email.toLowerCase(), password },
      headers: requestHeaders,
    });
  } catch (error) {
    const { summarizeDbError } = await import("@/lib/db/database-url");
    console.error(`[auth] staff login failed ${summarizeAuthError(error)} ${summarizeDbError(error)}`);
    const { diagnoseConfiguredDatabaseUrl } = await import("@/lib/db/database-url");
    redirect(
      `/login?error=${encodeURIComponent(toSafeAuthMessage(error, diagnoseConfiguredDatabaseUrl()))}`
    );
  }

  redirect(STAFF_HOME);
}

export async function logoutAction() {
  if (isDemoMode()) {
    const supabase = createClient();
    await supabase.auth.signOut();
    redirect("/login");
  }

  try {
    await getAuth().api.signOut({
      headers: await import("next/headers").then((m) => m.headers()),
    });
  } catch {
    // Session kann bereits ungültig sein.
  }
  redirect("/login");
}
