import Link from "next/link";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

import { CANDIDATE_VERIFY_EMAIL_PATH } from "@/lib/auth";
import {
  peekCandidateNeedsVerification,
  peekCandidateSession,
  peekStaffSession,
} from "@/lib/auth/public-session";
import { DEMO_CANDIDATE_LOGIN_HINT } from "@/lib/demo/candidate-accounts";
import { isDemoMode } from "@/lib/demo/mode";
import { candidateLoginAction } from "../actions";
import {
  AuthAlert,
  MarketingAuthShell,
  authButtonClass,
  authFineClass,
  authInputClass,
  authLabelClass,
  authLinkClass,
  authMutedClass,
} from "@/components/marketing/auth-shell";

export default async function CandidateLoginPage({
  searchParams,
}: {
  searchParams: { error?: string; status?: string };
}) {
  const candidate = await peekCandidateSession();
  if (candidate) redirect("/candidate/dashboard");
  if (await peekCandidateNeedsVerification()) redirect(CANDIDATE_VERIFY_EMAIL_PATH);
  const staff = await peekStaffSession();

  return (
    <MarketingAuthShell
      audience="candidate"
      kicker="Portal"
      title="Kandidaten-Anmeldung"
      description="Melde dich an, um dein Profil zu pflegen, Unterlagen hochzuladen und den Prüfstatus zu sehen. Kein Zugang zum internen CRM."
    >
      {staff ? (
        <AuthAlert tone="error">
          Du bist intern angemeldet. Eine Kandidaten-Anmeldung beendet die Recruiter-Sitzung und
          prüft die Rolle candidate.
        </AuthAlert>
      ) : null}
      {searchParams.status === "deleted" ? (
        <AuthAlert tone="ok">Dein Konto wurde gelöscht.</AuthAlert>
      ) : null}
      {searchParams.error ? <AuthAlert tone="error">{searchParams.error}</AuthAlert> : null}

      <form action={candidateLoginAction} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="email" className={authLabelClass}>
            E-Mail
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="username"
            className={authInputClass}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="password" className={authLabelClass}>
            Passwort
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            autoComplete="current-password"
            className={authInputClass}
          />
        </div>
        <button type="submit" className={authButtonClass}>
          Anmelden
        </button>
      </form>

      <p className="mt-5">
        <Link href="/login/forgot-password?from=candidate" className={`text-sm ${authLinkClass}`}>
          Passwort vergessen?
        </Link>
      </p>

      <p className={`mt-5 ${authMutedClass}`}>
        Noch kein Konto?{" "}
        <Link href="/candidate/register" className={authLinkClass}>
          Registrieren
        </Link>
      </p>

      {isDemoMode() ? (
        <p className={`mt-4 ${authFineClass}`}>
          Demo: {DEMO_CANDIDATE_LOGIN_HINT.email} / {DEMO_CANDIDATE_LOGIN_HINT.password}
        </p>
      ) : null}

      <p className={`mt-6 ${authFineClass}`}>
        Recruiter?{" "}
        <Link href="/login" className={authLinkClass}>
          Interner Login
        </Link>
        {" · "}
        <Link href="/" className={authLinkClass}>
          Startseite
        </Link>
      </p>
    </MarketingAuthShell>
  );
}
