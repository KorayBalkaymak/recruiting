import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  candidateDispatchBlockReason,
  claimLiveLabel,
  claimStatusLabel,
  evaluateClaimAttempt,
  evaluateConcurrentClaims,
  evaluateReleaseAttempt,
  hasRequiredApplicationDocument,
  isCandidateReadyToDispatch,
  isNewInRecruiterView,
  isRegisteredWithoutUploads,
  recruiterInactivity,
} from "./recruiter-workflow.ts";

describe("registered candidates without uploads", () => {
  it("includes registered accounts without a CV", () => {
    assert.equal(
      isRegisteredWithoutUploads({
        hasAccount: true,
        originalCvCount: 0,
        originalCertificateCount: 0,
        cvFilePath: null,
      }),
      true
    );
  });

  it("excludes staff-created candidates without a portal account", () => {
    assert.equal(
      isRegisteredWithoutUploads({
        hasAccount: false,
        originalCvCount: 0,
        originalCertificateCount: 0,
        cvFilePath: null,
      }),
      false
    );
  });

  it("still flags registered candidates when only a CV is present", () => {
    assert.equal(
      isRegisteredWithoutUploads({
        hasAccount: true,
        originalCvCount: 1,
        originalCertificateCount: 0,
        cvFilePath: null,
      }),
      true
    );
  });

  it("excludes registered candidates after CV and qualification uploads", () => {
    assert.equal(
      isRegisteredWithoutUploads({
        hasAccount: true,
        originalCvCount: 1,
        originalCertificateCount: 1,
        cvFilePath: null,
      }),
      false
    );
    assert.equal(
      isRegisteredWithoutUploads({
        hasAccount: true,
        originalCvCount: 0,
        originalCertificateCount: 1,
        cvFilePath: "candidates/cv.pdf",
      }),
      false
    );
  });

  it("does not treat an incomplete profile as missing documents", () => {
    assert.equal(
      hasRequiredApplicationDocument({
        originalCvCount: 1,
        originalCertificateCount: 1,
        cvFilePath: null,
      }),
      true
    );
    assert.equal(
      isRegisteredWithoutUploads({
        hasAccount: true,
        originalCvCount: 1,
        originalCertificateCount: 1,
        cvFilePath: null,
      }),
      false
    );
  });
});

describe("new arrivals in recruiter view", () => {
  const now = new Date("2026-11-19T12:00:00.000Z");

  it("includes candidates created within three days", () => {
    assert.equal(isNewInRecruiterView("2026-11-17T12:00:01.000Z", now), true);
  });

  it("excludes candidates created three days ago or earlier", () => {
    assert.equal(isNewInRecruiterView("2026-11-16T12:00:00.000Z", now), false);
  });
});

describe("recruiter inactivity warning", () => {
  const now = new Date("2026-11-19T12:00:00.000Z");

  it("flags candidates without a recruiter action timestamp", () => {
    const warning = recruiterInactivity(null, now);
    assert.equal(warning.stale, true);
    assert.equal(warning.label, "Noch nicht bearbeitet");
  });

  it("does not flag marketplace-approved candidates as unprocessed", () => {
    const warning = recruiterInactivity(null, now, { portalStatus: "approved" });
    assert.equal(warning.stale, false);
    assert.equal(warning.label, null);
  });

  it("stays quiet within three days of a recruiter action", () => {
    const warning = recruiterInactivity("2026-11-17T12:00:00.000Z", now);
    assert.equal(warning.stale, false);
    assert.equal(warning.label, null);
  });

  it("warns at three days and updates the copy afterwards", () => {
    const atThree = recruiterInactivity("2026-11-16T12:00:00.000Z", now);
    assert.equal(atThree.stale, true);
    assert.equal(atThree.days, 3);
    assert.equal(atThree.label, "Seit 3 Tagen nicht bearbeitet");

    const atFive = recruiterInactivity("2026-11-14T12:00:00.000Z", now);
    assert.equal(atFive.stale, true);
    assert.equal(atFive.days, 5);
    assert.equal(atFive.label, "Seit 5 Tagen nicht bearbeitet");
  });

  it("clears after a fresh recruiter action", () => {
    const warning = recruiterInactivity("2026-11-19T11:00:00.000Z", now);
    assert.equal(warning.stale, false);
  });
});

describe("candidate claim", () => {
  it("lets a recruiter take an unclaimed candidate", () => {
    assert.deepEqual(evaluateClaimAttempt({ claimedById: null }, "anna"), { ok: true });
  });

  it("blocks a second recruiter from taking the same candidate", () => {
    assert.deepEqual(evaluateClaimAttempt({ claimedById: "anna" }, "max"), {
      ok: false,
      reason: "claimed_by_other",
    });
  });

  it("lets the owner complete the claim and an admin force-release", () => {
    assert.deepEqual(evaluateReleaseAttempt({ claimedById: "anna" }, { id: "anna", canForce: false }), {
      ok: true,
      mode: "owner",
    });
    assert.deepEqual(evaluateReleaseAttempt({ claimedById: "anna" }, { id: "max", canForce: false }), {
      ok: false,
      reason: "forbidden",
    });
    assert.deepEqual(evaluateReleaseAttempt({ claimedById: "anna" }, { id: "gl", canForce: true }), {
      ok: true,
      mode: "force",
    });
  });

  it("keeps concurrent claims exclusive", () => {
    assert.deepEqual(evaluateConcurrentClaims(1, 0), { firstWon: true, secondWon: false, conflict: false });
    assert.deepEqual(evaluateConcurrentClaims(0, 1), { firstWon: false, secondWon: true, conflict: false });
    assert.deepEqual(evaluateConcurrentClaims(1, 1), { firstWon: true, secondWon: true, conflict: true });
  });

  it("formats list and live copy", () => {
    assert.equal(claimStatusLabel("Koray Balkaymak"), "In Bearbeitung durch Koray Balkaymak");
    assert.equal(claimLiveLabel("Koray Balkaymak"), "Koray bearbeitet diesen Kandidaten gerade.");
  });

  it("blocks sending a candidate that is still in Bearbeitung", () => {
    assert.equal(
      candidateDispatchBlockReason({ claimedById: "anna", status: "profil_fertig" }) != null,
      true
    );
    assert.equal(isCandidateReadyToDispatch({ claimedById: "anna", status: "profil_fertig" }), false);
    assert.equal(isCandidateReadyToDispatch({ claimedById: null, status: "in_bearbeitung" }), false);
    assert.equal(isCandidateReadyToDispatch({ claimedById: null, status: "neu_eingegangen" }), false);
    assert.equal(isCandidateReadyToDispatch({ claimedById: null, status: "profil_fertig" }), true);
    assert.equal(isCandidateReadyToDispatch({ claimedById: null, status: "in_einreichung" }), true);
    assert.equal(
      isCandidateReadyToDispatch({
        claimedById: "anna",
        status: "neu_eingegangen",
        portalStatus: "approved",
      }),
      true
    );
    assert.equal(
      isCandidateReadyToDispatch({
        claimedById: null,
        status: "inaktiv",
        portalStatus: "approved",
      }),
      false
    );
  });
});
