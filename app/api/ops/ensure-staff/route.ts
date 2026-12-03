import { NextResponse } from "next/server";
import { isInternalRole } from "@/lib/auth/roles";
import { ensureStaffCredential } from "@/lib/auth/ensure-staff";
import { RATE_LIMITS, enforceRateLimit, rateLimitKey } from "@/lib/security/rate-limit";
import { getRequestClientIp } from "@/lib/security/request-ip";

function authorized(request: Request): boolean {
  const expected = process.env.OPS_ENSURE_STAFF_KEY?.trim();
  if (!expected || expected.length < 24) return false;
  const header = request.headers.get("x-ops-key")?.trim();
  return Boolean(header && header === expected);
}

export async function POST(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const limit = await enforceRateLimit(
    rateLimitKey({ action: "ops_ensure_staff", ip: getRequestClientIp() }),
    RATE_LIMITS.login
  );
  if (!limit.ok) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  let body: {
    email?: string;
    password?: string;
    name?: string;
    role?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const name = String(body.name ?? "").trim();
  const role = String(body.role ?? "").trim();
  if (!isInternalRole(role)) {
    return NextResponse.json({ error: "invalid_role" }, { status: 400 });
  }

  try {
    const result = await ensureStaffCredential({ email, password, name, role });
    return NextResponse.json({ ok: true, email, role, created: result.created });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "failed" },
      { status: 400 }
    );
  }
}
