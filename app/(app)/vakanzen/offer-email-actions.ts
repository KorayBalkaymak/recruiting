"use server";

import { revalidatePath } from "next/cache";
import { isNextRuntimeControlError } from "@/lib/auth/next-runtime-error";
import type { ApprovalDecision, ApprovalSeat } from "@/lib/offers/email-approval";
import {
  decideOfferEmail,
  saveOfferEmailDraft,
  sendApprovedOfferEmail,
  submitOfferEmailForApproval,
} from "@/lib/offers/offer-email-service";
import type { OfferEmailDraftInput } from "@/lib/offers/offer-email-types";

function revalidateVacancy(vacancyId: string) {
  revalidatePath(`/vakanzen/${vacancyId}`);
  revalidatePath("/vakanzen");
  revalidatePath("/kunden");
  revalidatePath("/kunden", "layout");
  revalidatePath("/freigaben");
}

function fail(error: unknown) {
  if (isNextRuntimeControlError(error)) throw error;
  return {
    error: error instanceof Error && error.message ? error.message : "Aktion fehlgeschlagen.",
  };
}

export async function saveOfferEmailDraftAction(input: OfferEmailDraftInput) {
  try {
    await saveOfferEmailDraft(input);
    revalidateVacancy(input.vacancyId);
    return { ok: true as const };
  } catch (error) {
    return fail(error);
  }
}

export async function submitOfferEmailAction(input: OfferEmailDraftInput) {
  try {
    await submitOfferEmailForApproval(input);
    revalidateVacancy(input.vacancyId);
    return { ok: true as const };
  } catch (error) {
    return fail(error);
  }
}

export async function decideOfferEmailAction(input: {
  vacancyId: string;
  seat: ApprovalSeat;
  decision: ApprovalDecision;
  reason?: string;
  fingerprint: string;
}) {
  try {
    await decideOfferEmail(input);
    revalidateVacancy(input.vacancyId);
    return { ok: true as const };
  } catch (error) {
    return fail(error);
  }
}

export async function sendOfferEmailAction(input: { vacancyId: string; fingerprint: string }) {
  try {
    await sendApprovedOfferEmail(input);
    revalidateVacancy(input.vacancyId);
    return { ok: true as const };
  } catch (error) {
    return fail(error);
  }
}
