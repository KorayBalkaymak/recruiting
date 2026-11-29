import "server-only";

import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { resolveDatabaseUrl } from "@/lib/db/database-url";
import * as schema from "@/lib/db/schema";
import { isDemoMode } from "@/lib/demo/mode";
import { isCandidateSignup } from "./candidate-context";
import { isInternalInvite } from "./invite-context";
import { CANDIDATE_ROLE, isInternalRole, type InternalRole } from "./roles";
import { ensureCandidatePortalRows } from "./ensure-candidate-portal";
import { deliverCandidateVerificationEmail, deliverPasswordSetupEmail } from "@/lib/mail/send";
import { PASSWORD_TOKEN_TTL_SECONDS } from "@/lib/mail/secure-token";
import { collectAuthTrustedOrigins, resolveAuthBaseUrl } from "./app-base-url";
import { EMAIL_VERIFICATION_EXPIRES_IN, runCandidateVerificationSend } from "./email-verification";

function requireAuthEnv() {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("BETTER_AUTH_SECRET fehlt oder ist zu kurz (mind. 32 Zeichen).");
  }
  const baseURL = resolveAuthBaseUrl(process.env);
  // Validates / strips quotes; also accepts Vercel Neon POSTGRES_URL fallbacks.
  resolveDatabaseUrl(process.env);
  return { secret, baseURL };
}

let authInstance: ReturnType<typeof createAuth> | null = null;

/** Creates or repairs candidate domain rows for a Better Auth user. */
export async function provisionCandidateAccount(user: {
  id: string;
  name: string;
  email: string;
}) {
  await ensureCandidatePortalRows(user);
}

function createAuth() {
  const { secret, baseURL } = requireAuthEnv();
  const db = getDb();

  return betterAuth({
    appName: "CMS Recruiting-Plattform",
    baseURL,
    secret,
    trustedOrigins: async (request) => {
      const origins = collectAuthTrustedOrigins(process.env);
      const header = request?.headers.get("origin") || request?.headers.get("referer");
      if (!header) return origins;
      try {
        const origin = new URL(header).origin;
        const host = new URL(origin).hostname;
        const vercelHost = process.env.VERCEL_URL?.replace(/^https?:\/\//, "").split("/")[0];
        const prodHost = process.env.VERCEL_PROJECT_PRODUCTION_URL?.replace(/^https?:\/\//, "").split(
          "/"
        )[0];
        if (host && (host === vercelHost || host === prodHost || origins.includes(origin))) {
          if (!origins.includes(origin)) origins.push(origin);
        }
      } catch {
        // ignore malformed origin
      }
      return origins;
    },
    database: drizzleAdapter(db, {
      provider: "pg",
      // neon-http has no interactive transactions; sequential writes stay fail-closed.
      transaction: false,
      schema: {
        user: schema.authUser,
        session: schema.authSession,
        account: schema.authAccount,
        verification: schema.authVerification,
      },
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      /**
       * Official Better Auth option (1.7.x). Prevents signUpEmail from creating
       * a session / Set-Cookie so invite flows cannot replace the admin session.
       * Candidate register must not auto-login before e-mail verification.
       *
       * Do not set requireEmailVerification: it would also block staff invites
       * whose emailVerified stays false by design.
       */
      autoSignIn: false,
      revokeSessionsOnPasswordReset: true,
      /** Better Auth default is 3600s; explicit for invite + forgot-password links. */
      resetPasswordTokenExpiresIn: PASSWORD_TOKEN_TTL_SECONDS,
      sendResetPassword: async ({ user, url, token }) => {
        await deliverPasswordSetupEmail({ user, url, token });
      },
    },
    emailVerification: {
      /**
       * sendOnSignUp is false: Better Auth wraps that send in
       * runInBackgroundOrAwait, which swallows Resend errors.
       * Candidate register sends explicitly and fails closed.
       */
      sendOnSignUp: false,
      sendOnSignIn: false,
      autoSignInAfterVerification: false,
      expiresIn: EMAIL_VERIFICATION_EXPIRES_IN,
      sendVerificationEmail: async ({ user, url, token }) => {
        await runCandidateVerificationSend(user as { email?: string; role?: unknown }, () =>
          deliverCandidateVerificationEmail({ user, url, token })
        );
      },
    },
    user: {
      additionalFields: {
        role: {
          type: "string",
          required: false,
          defaultValue: "recruiter",
          input: false,
        },
      },
    },
    /**
     * Signed session_data cookie so Edge middleware can resolve role without
     * cookie-presence-only checks. Authoritative get-session remains fallback.
     */
    session: {
      cookieCache: {
        enabled: true,
        maxAge: 5 * 60,
      },
    },
    advanced: {
      database: {
        generateId: () => crypto.randomUUID(),
      },
      trustedProxyHeaders: Boolean(process.env.VERCEL),
      useSecureCookies: baseURL.startsWith("https://"),
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            if (isCandidateSignup()) {
              return {
                data: {
                  ...user,
                  role: CANDIDATE_ROLE,
                },
              };
            }
            if (isInternalInvite()) {
              return { data: user };
            }
            throw new Error("Öffentliche Registrierung ist nur für Kandidaten freigeschaltet.");
          },
          after: async (user) => {
            if (isCandidateSignup() || user.role === CANDIDATE_ROLE) {
              await provisionCandidateAccount(user);
              return;
            }
            const role: InternalRole = isInternalRole(user.role) ? user.role : "recruiter";
            await db.insert(schema.profiles).values({
              id: user.id,
              fullName: user.name,
              email: user.email,
              role,
            });
          },
        },
      },
    },
    plugins: [nextCookies()],
  });
}

export function getAuth() {
  if (isDemoMode()) {
    throw new Error("Better Auth ist im Demo-Modus nicht aktiv.");
  }
  if (!authInstance) {
    authInstance = createAuth();
  }
  return authInstance;
}

export async function syncAuthUserRole(userId: string, role: InternalRole) {
  const db = getDb();
  await db.update(schema.authUser).set({ role, updatedAt: new Date() }).where(eq(schema.authUser.id, userId));
}
