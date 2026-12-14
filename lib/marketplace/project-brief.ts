export type MarketplaceWorkMode = "remote" | "onsite";

export type MarketplaceProjectBrief = {
  projectStart: string;
  projectDuration: string;
  billingRateBudget: string;
  location: string;
  workMode: MarketplaceWorkMode;
  remotePercent: number;
  onsitePercent: number;
};

function trim(value: string | undefined, max: number) {
  return (value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

function isIsoDateOnly(value: string) {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function parsePercent(value: string | undefined) {
  const parsed = Number(String(value ?? "").replace("%", "").replace(",", ".").trim());
  if (!Number.isFinite(parsed)) return null;
  return parsed;
}

export function parseBudgetAmount(value: string) {
  const match = value.replace(",", ".").match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const amount = Number(match[1]);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return amount.toFixed(2);
}

export function parseMarketplaceProjectBrief(input: {
  projectStart?: string;
  projectDuration?: string;
  billingRateBudget?: string;
  location?: string;
  workMode?: string;
  workModeShare?: string;
  remotePercent?: string;
  onsitePercent?: string;
}): MarketplaceProjectBrief {
  const projectStart = trim(input.projectStart, 10);
  const projectDuration = trim(input.projectDuration, 80);
  const billingRateBudget = trim(input.billingRateBudget, 80);
  const location = trim(input.location, 80);
  const workMode = trim(input.workMode, 12).toLowerCase();

  if (!isIsoDateOnly(projectStart)) throw new Error("Bitte den Projektstart als Datum angeben.");
  if (projectDuration.length < 2) throw new Error("Bitte die Projektlaufzeit angeben.");
  if (billingRateBudget.length < 2) {
    throw new Error("Bitte den Verrechnungssatz bzw. das Budget angeben.");
  }
  if (location.length < 2) throw new Error("Bitte den Standort angeben.");
  if (workMode !== "remote" && workMode !== "onsite") {
    throw new Error("Bitte Remote oder Onsite auswählen.");
  }

  const share = parsePercent(input.workModeShare);
  if (share == null || share < 0 || share > 100) {
    throw new Error("Bitte den Anteil in Prozent angeben (0–100).");
  }

  const remotePercent = workMode === "remote" ? share : 100 - share;
  const onsitePercent = workMode === "onsite" ? share : 100 - share;

  return {
    projectStart,
    projectDuration,
    billingRateBudget,
    location,
    workMode,
    remotePercent,
    onsitePercent,
  };
}

export function formatProjectBriefLines(brief: MarketplaceProjectBrief) {
  return [
    `Projektstart: ${brief.projectStart}`,
    `Projektlaufzeit: ${brief.projectDuration}`,
    `Verrechnungssatz / Budget: ${brief.billingRateBudget}`,
    `Standort: ${brief.location}`,
    `Einsatzmodell: ${brief.workMode === "remote" ? "Remote" : "Onsite"}`,
    `Remote: ${brief.remotePercent} %`,
    `Onsite: ${brief.onsitePercent} %`,
  ];
}

export const MARKETPLACE_PROJECT_FIELD_NAMES = [
  "projectStart",
  "projectDuration",
  "billingRateBudget",
  "location",
  "workMode",
  "workModeShare",
] as const;
