"use server";

import { revalidatePath } from "next/cache";
import {
  submitMarketplaceInterest,
  submitOpenMarketplaceRequest,
} from "@/lib/marketplace/submit-interest";
import { readMarketplacePdfFiles } from "@/lib/marketplace/request-documents";
import { getRequestClientIp } from "@/lib/security/request-ip";

export async function submitCompanyInterestAction(formData: FormData) {
  const { RATE_LIMITS, enforceRateLimit, rateLimitKey } = await import("@/lib/security/rate-limit");
  const email = String(formData.get("email") ?? "");
  const limit = await enforceRateLimit(
    rateLimitKey({
      action: "marketplace_interest",
      ip: getRequestClientIp(),
      email,
    }),
    RATE_LIMITS.marketplaceInterest
  );
  if (!limit.ok) {
    return { ok: false as const, error: "Zu viele Anfragen. Bitte später erneut versuchen." };
  }

  try {
    await submitMarketplaceInterest({
      candidateId: String(formData.get("candidateId") ?? ""),
      companyName: String(formData.get("companyName") ?? ""),
      contactName: String(formData.get("contactName") ?? ""),
      email,
      phone: String(formData.get("phone") ?? ""),
      projectStart: String(formData.get("projectStart") ?? ""),
      projectDuration: String(formData.get("projectDuration") ?? ""),
      billingRateBudget: String(formData.get("billingRateBudget") ?? ""),
      location: String(formData.get("location") ?? ""),
      workMode: String(formData.get("workMode") ?? ""),
      workModeShare: String(formData.get("workModeShare") ?? ""),
      message: String(formData.get("message") ?? ""),
      pdfs: await readMarketplacePdfFiles(formData),
    });
  } catch (error) {
    return {
      ok: false as const,
      error: error instanceof Error ? error.message : "Anfrage konnte nicht gesendet werden.",
    };
  }

  revalidatePath("/anfragen");
  revalidatePath("/vakanzen");
  revalidatePath("/kunden");
  return { ok: true as const };
}

export async function submitOpenMarketplaceRequestAction(formData: FormData) {
  const { RATE_LIMITS, enforceRateLimit, rateLimitKey } = await import("@/lib/security/rate-limit");
  const email = String(formData.get("email") ?? "");
  const limit = await enforceRateLimit(
    rateLimitKey({
      action: "marketplace_open_request",
      ip: getRequestClientIp(),
      email,
    }),
    RATE_LIMITS.marketplaceInterest
  );
  if (!limit.ok) {
    return { ok: false as const, error: "Zu viele Anfragen. Bitte später erneut versuchen." };
  }

  try {
    await submitOpenMarketplaceRequest({
      companyName: String(formData.get("companyName") ?? ""),
      contactName: String(formData.get("contactName") ?? ""),
      email,
      phone: String(formData.get("phone") ?? ""),
      role: String(formData.get("role") ?? ""),
      projectStart: String(formData.get("projectStart") ?? ""),
      projectDuration: String(formData.get("projectDuration") ?? ""),
      billingRateBudget: String(formData.get("billingRateBudget") ?? ""),
      location: String(formData.get("location") ?? ""),
      workMode: String(formData.get("workMode") ?? ""),
      workModeShare: String(formData.get("workModeShare") ?? ""),
      message: String(formData.get("message") ?? ""),
      pdfs: await readMarketplacePdfFiles(formData),
    });
  } catch (error) {
    return {
      ok: false as const,
      error: error instanceof Error ? error.message : "Anfrage konnte nicht gesendet werden.",
    };
  }

  revalidatePath("/anfragen");
  revalidatePath("/vakanzen");
  revalidatePath("/kunden");
  return { ok: true as const };
}
