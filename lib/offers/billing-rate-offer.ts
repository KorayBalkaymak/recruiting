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
