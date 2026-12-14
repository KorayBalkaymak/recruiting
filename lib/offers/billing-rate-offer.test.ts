import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  defaultOfferDetailsFromRate,
  defaultOfferEmailBodyText,
  extractVacancyBillingRate,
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
});
