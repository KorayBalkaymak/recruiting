export type PublicMarketplaceProfile = {
  id: string;
  displayName: string;
  desiredRole: string | null;
  city: string | null;
  postalCode: string | null;
  country: string | null;
  hourlyRateNet: number | null;
  availabilityDate: string | null;
  skills: string[];
  keywords: string[];
  qualifications: string[];
  hasExpose: boolean;
};

export type PublicMarketplaceFilter = {
  beruf?: string;
  q?: string;
};

/** Stable public alias — never the real first or last name. */
export function createAnonymizedPublicName(candidateId: string) {
  const token = candidateId.replace(/-/g, "").slice(0, 4).toUpperCase();
  return token ? `CMS-${token}` : "CMS-TALENT";
}

export function readStoredPublicName(profile: unknown): string | null {
  if (!profile || typeof profile !== "object") return null;
  const name = (profile as Record<string, unknown>).publicName;
  return typeof name === "string" && name.trim() ? name.trim() : null;
}

export function publicDisplayName(
  candidateId: string,
  storedProfile?: unknown
) {
  return readStoredPublicName(storedProfile) ?? createAnonymizedPublicName(candidateId);
}

export function normalizeBerufFilter(value: string | undefined | null) {
  const trimmed = value?.trim() ?? "";
  if (!trimmed || trimmed.toLowerCase() === "alle") return "";
  return trimmed;
}

export function matchesPublicMarketplaceFilter(
  profile: Pick<
    PublicMarketplaceProfile,
    "desiredRole" | "displayName" | "city" | "skills" | "keywords" | "qualifications"
  >,
  filter: PublicMarketplaceFilter
): boolean {
  const beruf = normalizeBerufFilter(filter.beruf).toLowerCase();
  if (beruf && (profile.desiredRole ?? "").trim().toLowerCase() !== beruf) {
    return false;
  }

  const q = filter.q?.trim().toLowerCase() ?? "";
  if (!q) return true;

  const haystack = [
    profile.desiredRole,
    profile.displayName,
    profile.city,
    ...(profile.skills ?? []),
    ...(profile.keywords ?? []),
    ...(profile.qualifications ?? []),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  return haystack.includes(q);
}

export function uniqueDesiredRoles(profiles: PublicMarketplaceProfile[]) {
  const seen = new Set<string>();
  const roles: string[] = [];
  for (const profile of profiles) {
    const role = profile.desiredRole?.trim();
    if (!role) continue;
    const key = role.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    roles.push(role);
  }
  return roles.sort((a, b) => a.localeCompare(b, "de"));
}
