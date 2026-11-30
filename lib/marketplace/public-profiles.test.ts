import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createAnonymizedPublicName,
  matchesPublicMarketplaceFilter,
  publicDisplayName,
  uniqueDesiredRoles,
} from "./public-profiles.ts";

describe("public marketplace listing", () => {
  it("never uses the real name on the public marketplace", () => {
    const id = "a1b2c3d4-0000-4000-8000-000000000001";
    assert.equal(createAnonymizedPublicName(id), "CMS-A1B2");
    assert.equal(publicDisplayName(id), "CMS-A1B2");
    assert.equal(publicDisplayName(id, { publicName: "CMS-9K2M" }), "CMS-9K2M");
  });

  it("filters only by exact desired role and optional search text", () => {
    const backend = {
      desiredRole: "Senior Backend Developer",
      displayName: "CMS-A1B2",
      city: "Köln",
      skills: ["TypeScript"],
      keywords: [],
      qualifications: [],
    };
    assert.equal(
      matchesPublicMarketplaceFilter(backend, { beruf: "Senior Backend Developer" }),
      true
    );
    assert.equal(matchesPublicMarketplaceFilter(backend, { beruf: "Controller" }), false);
    assert.equal(matchesPublicMarketplaceFilter(backend, { q: "cms-a1b2" }), true);
    assert.equal(matchesPublicMarketplaceFilter(backend, { q: "sap" }), false);
  });

  it("collects unique roles for the filter", () => {
    assert.deepEqual(
      uniqueDesiredRoles([
        {
          id: "1",
          displayName: "A",
          desiredRole: "Controller",
          city: null,
          postalCode: null,
          country: null,
          hourlyRateNet: null,
          availabilityDate: null,
          skills: [],
          keywords: [],
          qualifications: [],
          hasExpose: true,
        },
        {
          id: "2",
          displayName: "B",
          desiredRole: "controller",
          city: null,
          postalCode: null,
          country: null,
          hourlyRateNet: null,
          availabilityDate: null,
          skills: [],
          keywords: [],
          qualifications: [],
          hasExpose: true,
        },
        {
          id: "3",
          displayName: "C",
          desiredRole: "Projektleiterin",
          city: null,
          postalCode: null,
          country: null,
          hourlyRateNet: null,
          availabilityDate: null,
          skills: [],
          keywords: [],
          qualifications: [],
          hasExpose: true,
        },
      ]),
      ["Controller", "Projektleiterin"]
    );
  });
});
