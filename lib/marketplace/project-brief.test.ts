import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  parseBudgetAmount,
  parseMarketplaceProjectBrief,
} from "./project-brief.ts";

describe("marketplace project brief", () => {
  it("fills the other share after choosing remote or onsite", () => {
    const remote = parseMarketplaceProjectBrief({
      projectStart: "2027-02-01",
      projectDuration: "6 Monate",
      billingRateBudget: "95 EUR/Std.",
      location: "München",
      workMode: "remote",
      workModeShare: "80",
    });
    assert.equal(remote.workMode, "remote");
    assert.equal(remote.remotePercent, 80);
    assert.equal(remote.onsitePercent, 20);
    assert.equal(parseBudgetAmount(remote.billingRateBudget), "95.00");

    const onsite = parseMarketplaceProjectBrief({
      projectStart: "2027-02-01",
      projectDuration: "6 Monate",
      billingRateBudget: "95 EUR/Std.",
      location: "München",
      workMode: "onsite",
      workModeShare: "100",
    });
    assert.equal(onsite.workMode, "onsite");
    assert.equal(onsite.onsitePercent, 100);
    assert.equal(onsite.remotePercent, 0);
  });

  it("rejects missing project fields", () => {
    assert.throws(
      () =>
        parseMarketplaceProjectBrief({
          projectStart: "",
          projectDuration: "6 Monate",
          billingRateBudget: "95 EUR/Std.",
          location: "München",
          workMode: "remote",
          workModeShare: "80",
        }),
      /Projektstart/
    );
  });

  it("rejects a missing work-mode choice", () => {
    assert.throws(
      () =>
        parseMarketplaceProjectBrief({
          projectStart: "2027-02-01",
          projectDuration: "6 Monate",
          billingRateBudget: "95 EUR/Std.",
          location: "München",
          workModeShare: "80",
        }),
      /Remote oder Onsite/
    );
  });
});
