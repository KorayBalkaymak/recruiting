import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyRateToOfferEmailBody,
  defaultOfferDetailsFromRate,
  defaultOfferEmailBodyText,
  extractVacancyAssignmentHints,
  extractVacancyBillingRate,
  formatOfferFromCalculator,
} from "./billing-rate-offer.ts";

describe("billing rate offer", () => {
  it("prefers the marketplace Verrechnungssatz line from requirements", () => {
    assert.equal(
      extractVacancyBillingRate({
        requirements: "Firma: Acme\nVerrechnungssatz / Budget: 95 EUR/Std.\nStandort: München",
        budgetMax: "120.00",
        currency: "EUR",
      }),
      "95 EUR/Std."
    );
  });

  it("falls back to budget_max as hourly offer", () => {
    assert.equal(
      extractVacancyBillingRate({
        requirements: "Keine Rate",
        budgetMax: "95.00",
        currency: "EUR",
      }),
      "95 EUR/Std. (netto)"
    );
  });

  it("puts the rate into default body and offer details", () => {
    const rate = "95 EUR/Std.";
    assert.match(
      defaultOfferEmailBodyText({
        contactName: "Müller",
        vacancyTitle: "Interesse an CMS-72B1",
        billingRate: rate,
      }),
      /Verrechnungssatz von 95 EUR\/Std/
    );
    assert.equal(defaultOfferDetailsFromRate(rate), "Angebot\nVerrechnungssatz: 95 EUR/Std.");
  });

  it("reads assignment hints and writes calculator rates into the mail", () => {
    assert.deepEqual(
      extractVacancyAssignmentHints({
        requirements: "Projektlaufzeit: 6 Monate\nStandort: München",
        location: "Berlin",
      }),
      { durationMonths: "6", location: "München" }
    );
    const offer = formatOfferFromCalculator({
      recommendedHourlyRate: 187,
      currency: "EUR",
      factorLabel: "Standard",
      factorValue: 2.2,
      requestedRate: "95 EUR/Std.",
    });
    assert.match(offer.details, /Verrechnungssatz:/);
    assert.match(offer.details, /Kundenwunsch: 95 EUR\/Std/);
    assert.match(
      applyRateToOfferEmailBody("Hallo.\n\nAnbei erhalten Sie unser Angebot.", offer.rate),
      /Verrechnungssatz von /
    );
  });
});
