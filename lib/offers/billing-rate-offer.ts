export function extractVacancyBillingRate(input: {
  requirements?: string | null;
  budgetMax?: string | number | null;
  currency?: string | null;
}): string | null {
  const line = String(input.requirements ?? "")
    .split("\n")
    .map((item) => item.trim())
    .find((item) => /^Verrechnungssatz\s*\/\s*Budget:/i.test(item));
  if (line) {
    const value = line.replace(/^Verrechnungssatz\s*\/\s*Budget:\s*/i, "").trim();
    if (value) return value;
  }

  if (input.budgetMax == null || String(input.budgetMax).trim() === "") return null;
  const amount = String(input.budgetMax).trim();
  const currency = String(input.currency ?? "EUR").trim() || "EUR";
  if (/std|eur|€/i.test(amount)) return amount;
  const numeric = Number(amount.replace(",", "."));
  const formatted = Number.isFinite(numeric) ? String(numeric) : amount;
  return `${formatted} ${currency}/Std. (netto)`;
}

export function defaultOfferDetailsFromRate(rate: string | null) {
  if (!rate) return "";
  return `Angebot\nVerrechnungssatz: ${rate}`;
}

export function defaultOfferEmailBodyText(input: {
  contactName: string;
  vacancyTitle: string;
  billingRate: string | null;
  senderName?: string;
}) {
  const offerLine = input.billingRate
    ? `Anbei erhalten Sie unser Angebot zu einem Verrechnungssatz von ${input.billingRate}.`
    : "Anbei erhalten Sie unser Angebot.";
  return `Guten Tag ${input.contactName || "Damen und Herren"},

vielen Dank für Ihre Anfrage „${input.vacancyTitle}“. ${offerLine}

Für Rückfragen stehen wir Ihnen gerne zur Verfügung.

Mit freundlichen Grüßen
${input.senderName || "CMS Talents"}`;
}

export function extractVacancyAssignmentHints(input: {
  requirements?: string | null;
  location?: string | null;
}) {
  const lines = String(input.requirements ?? "")
    .split("\n")
    .map((item) => item.trim());
  const durationLine = lines.find((item) => /^Projektlaufzeit:/i.test(item));
  const locationLine = lines.find((item) => /^Standort:/i.test(item));
  const months = durationLine?.match(/(\d+(?:[.,]\d+)?)/)?.[1]?.replace(",", ".") ?? null;
  const location =
    (locationLine?.replace(/^Standort:\s*/i, "").trim() || String(input.location ?? "").trim() || "").trim() ||
    null;
  return { durationMonths: months, location };
}

export function formatOfferFromCalculator(input: {
  recommendedHourlyRate: number;
  currency: string;
  factorLabel: string;
  factorValue: number;
  requestedRate?: string | null;
}) {
  const rate = `${input.recommendedHourlyRate.toLocaleString("de-DE")} ${input.currency}/Std. (netto)`;
  const details = [
    "Angebot",
    `Verrechnungssatz: ${rate}`,
    `Kalkulation: ${input.factorLabel} (${input.factorValue.toFixed(1)}×)`,
    input.requestedRate ? `Kundenwunsch: ${input.requestedRate}` : null,
  ]
    .filter((line): line is string => Boolean(line))
    .join("\n");
  return { rate, details };
}

export function applyRateToOfferEmailBody(body: string, rate: string) {
  const sentence = `Anbei erhalten Sie unser Angebot zu einem Verrechnungssatz von ${rate}.`;
  if (/Anbei erhalten Sie unser Angebot[^.]*\./.test(body)) {
    return body.replace(/Anbei erhalten Sie unser Angebot[^.]*\./, sentence);
  }
  return `${body.trim()}\n\n${sentence}`;
}
