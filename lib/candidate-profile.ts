export type AnonymizedProfile = {
  summary: string;
  qualifications: string[];
  industry_experience: string[];
  certificates: string[];
  work_history: {
    role: string;
    period: string;
    description: string;
  }[];
  skills: string[];
};

export const emptyProfile: AnonymizedProfile = {
  summary: "",
  qualifications: [],
  industry_experience: [],
  certificates: [],
  work_history: [],
  skills: [],
};

export function toProfile(raw: unknown): AnonymizedProfile {
  const value = (raw ?? {}) as Partial<AnonymizedProfile>;
  return {
    summary: value.summary ?? "",
    qualifications: value.qualifications ?? [],
    industry_experience: value.industry_experience ?? [],
    certificates: value.certificates ?? [],
    work_history: value.work_history ?? [],
    skills: value.skills ?? [],
  };
}

// Vorlagen für den Aufbau des Exposés (steuert nur Reihenfolge/Layout beim PDF-Export)
export const profileTemplates = [
  { value: "standard", label: "Standard-Exposé" },
  { value: "kompakt", label: "Kompakt (1 Seite)" },
  { value: "senior", label: "Senior-/Führungsprofil" },
] as const;

export type ProfileTemplate = (typeof profileTemplates)[number]["value"];
