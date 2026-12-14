import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  parseBudgetAmount,
  parseMarketplaceProjectBrief,
} from "./project-brief.ts";

describe("marketplace project brief", () => {
  it("accepts a complete brief whose remote and onsite share is 100%", () => {
    const brief = parseMarketplaceProjectBrief({
      projectStart: "2027-02-01",
      projectDuration: "6 Monate",
      billingRateBudget: "95 EUR/Std.",
      location: "München",
      remotePercent: "40",
      onsitePercent: "60",
    });
    assert.equal(brief.remotePercent, 40);
    assert.equal(brief.onsitePercent, 60);
    assert.equal(parseBudgetAmount(brief.billingRateBudget), "95.00");
  });

  it("rejects missing project fields", () => {
    assert.throws(
      () =>
        parseMarketplaceProjectBrief({
          projectStart: "",
          projectDuration: "6 Monate",
          billingRateBudget: "95 EUR/Std.",
          location: "München",
          remotePercent: "40",
          onsitePercent: "60",
        }),
      /Projektstart/
    );
  });

  it("rejects remote and onsite that do not add up to 100", () => {
    assert.throws(
      () =>
        parseMarketplaceProjectBrief({
          projectStart: "2027-02-01",
          projectDuration: "6 Monate",
          billingRateBudget: "95 EUR/Std.",
          location: "München",
          remotePercent: "70",
          onsitePercent: "70",
        }),
      /100 %/
    );
  });
});
